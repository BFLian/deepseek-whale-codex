#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConfigStore } from '../runtime/config.mjs';
import { dayKey, readJson, writeJson } from '../runtime/paths.mjs';

const MARKER = 'currentWhaleApproximateV1';
const SOURCE = 'current-whale-approximation-v1';

function roundMoney(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new Error('旧账本包含无效金额');
  return Math.round((number + Number.EPSILON) * 1e8) / 1e8;
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function sameMoney(left, right) {
  return Math.abs(roundMoney(left ?? 0) - roundMoney(right ?? 0)) < 1e-8;
}

function freshLedger() {
  return { version: 1, date: '', observed: 0, observedExact: '0', firstObservation: null, lastObservation: null, history: {}, events: [] };
}

export function readLegacyUsage(file) {
  const raw = fs.readFileSync(file);
  let value;
  try {
    value = JSON.parse(raw.toString('utf8').replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('旧版 usage.json 无法解析');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('旧版 usage.json 格式无效');
  const days = new Map();
  if (Array.isArray(value.history)) {
    for (const entry of value.history) {
      if (!entry || !validDate(entry.date)) continue;
      days.set(entry.date, roundMoney(entry.usage ?? entry.todayUsage ?? 0));
    }
  }
  if (validDate(value.date)) days.set(value.date, roundMoney(value.todayUsage ?? 0));
  const currency = typeof value.lastCurrency === 'string' && /^[A-Z]{3}$/.test(value.lastCurrency.toUpperCase())
    ? value.lastCurrency.toUpperCase() : 'CNY';
  const lastBalance = Number.isFinite(Number(value.lastBalance)) && Number(value.lastBalance) >= 0
    ? roundMoney(value.lastBalance) : null;
  return {
    days,
    currency,
    lastBalance,
    currentDate: validDate(value.date) ? value.date : null,
    sourceSha256: crypto.createHash('sha256').update(raw).digest('hex'),
  };
}

function defaultSourceDir() {
  return path.join(os.homedir(), '.deepseek-whale');
}

function defaultTargetDir(env = process.env) {
  return path.join(path.resolve(env.CODEX_HOME || path.join(os.homedir(), '.codex')), 'whale-widget');
}

function resolveAccountId({ targetDir, codexHome, env, resolver }) {
  if (resolver) return resolver();
  const context = new ConfigStore({ dataDir: targetDir, codexHome, env }).resolve();
  return context.accountId;
}

function backupLedger(file, backupDir, now) {
  if (!fs.existsSync(file)) return null;
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = now.toISOString().replace(/[-:.TZ]/g, '');
  const destination = path.join(backupDir, `ledger-before-current-whale-import-${stamp}.json`);
  fs.copyFileSync(file, destination, fs.constants.COPYFILE_EXCL);
  return destination;
}

export function importCurrentLedger({
  sourceDir = defaultSourceDir(),
  targetDir = defaultTargetDir(),
  codexHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex'),
  env = process.env,
  accountId: suppliedAccountId = null,
  now = new Date(),
  dryRun = false,
} = {}) {
  const sourceFile = path.join(sourceDir, 'usage.json');
  if (!fs.existsSync(sourceFile)) throw new Error(`找不到旧版账本：${sourceFile}`);
  const legacy = readLegacyUsage(sourceFile);
  const accountId = suppliedAccountId || resolveAccountId({ targetDir, codexHome, env });
  if (!/^[a-f0-9]{24}$/.test(accountId)) throw new Error('无法确定当前 Codex API 的匿名账本标识');
  const scope = accountId + '-' + legacy.currency;
  const ledgerFile = path.join(targetDir, 'ledgers', scope + '.json');
  const existing = fs.existsSync(ledgerFile) ? readJson(ledgerFile, freshLedger()) : freshLedger();
  existing.history ||= {};
  existing.events ||= [];
  const previousMarker = existing.imports?.[MARKER] || null;
  if (previousMarker?.sourceSha256 === legacy.sourceSha256) {
    return {
      ok: true,
      changed: false,
      dryRun,
      scope,
      currency: legacy.currency,
      ledgerFile,
      importedDays: previousMarker.days ? Object.keys(previousMarker.days).length : 0,
      skippedExisting: [],
      accountSha256: crypto.createHash('sha256').update(accountId).digest('hex'),
    };
  }

  const today = dayKey(now.getTime());
  const importedAt = now.toISOString();
  const report = {
    ok: true,
    changed: false,
    dryRun,
    scope,
    currency: legacy.currency,
    ledgerFile,
    importedDays: 0,
    updatedLegacyDays: 0,
    addedCurrentDelta: 0,
    importedCurrent: 0,
    skippedExisting: [],
    supersededCurrent: false,
    accountSha256: crypto.createHash('sha256').update(accountId).digest('hex'),
  };
  const priorDays = previousMarker?.days || {};

  for (const [date, amount] of [...legacy.days].sort(([left], [right]) => left.localeCompare(right))) {
    if (date === today) continue;
    const current = existing.history[date];
    const prior = Object.hasOwn(priorDays, date) ? roundMoney(priorDays[date]) : null;
    if (!current) {
      existing.history[date] = { total: amount, since: null, source: SOURCE, importedAt };
      report.importedDays++;
      report.changed = true;
    } else if (current.source === SOURCE && prior !== null && !sameMoney(prior, amount) && sameMoney(current.total, prior)) {
      existing.history[date] = { total: amount, since: null, source: SOURCE, importedAt };
      report.updatedLegacyDays++;
      report.changed = true;
    } else {
      report.skippedExisting.push(date);
    }
  }

  const pendingToday = legacy.days.has(today) ? roundMoney(legacy.days.get(today)) : 0;
  const priorToday = previousMarker?.date === today ? roundMoney(previousMarker.days?.[today] ?? 0) : null;
  let currentOwnedByImporter = previousMarker?.currentOwnedByImporter === true;
  if (priorToday === null) {
    if (existing.date !== today && existing.date && existing.observed > 0) {
      existing.history[existing.date] ||= { total: roundMoney(existing.observed), since: existing.firstObservation || null };
    }
    if (existing.date !== today) {
      existing.date = today;
      existing.observed = 0;
      existing.observedExact = '0';
      existing.firstObservation = null;
      report.changed = true;
    }
    if (pendingToday > 0 && !existing.firstObservation && roundMoney(existing.observed) === 0) {
      existing.observed = pendingToday;
      existing.observedExact = String(pendingToday);
      existing.firstObservation = now.getTime();
      if (legacy.lastBalance !== null) existing.lastObservation = { balance: legacy.lastBalance, used: null, at: now.getTime() };
      report.importedCurrent = pendingToday;
      currentOwnedByImporter = true;
      report.changed = true;
    } else if (pendingToday > 0) {
      report.skippedExisting.push(today);
      currentOwnedByImporter = false;
    } else {
      currentOwnedByImporter = !existing.firstObservation && roundMoney(existing.observed) === 0;
    }
  } else {
    const delta = roundMoney(pendingToday - priorToday);
    const markerSampleAt = previousMarker.lastObservationAt ?? previousMarker.at;
    const ledgerHasRealSample = existing.lastObservation?.at &&
      previousMarker.lastObservationAt &&
      existing.lastObservation.at !== previousMarker.lastObservationAt;
    if (delta > 0 && currentOwnedByImporter && existing.date === today && sameMoney(existing.observed, previousMarker.observedAfterImport) && !ledgerHasRealSample) {
      existing.observed = roundMoney(existing.observed + delta);
      existing.observedExact = String(existing.observed);
      if (legacy.lastBalance !== null) existing.lastObservation = { balance: legacy.lastBalance, used: null, at: now.getTime() };
      report.addedCurrentDelta = delta;
      report.changed = true;
    } else if (delta > 0) {
      report.supersededCurrent = true;
      report.skippedExisting.push(today);
      currentOwnedByImporter = false;
    }
  }

  const days = Object.fromEntries([...legacy.days].map(([date, amount]) => [date, amount]));
  const marker = {
    source: SOURCE,
    sourceSha256: legacy.sourceSha256,
    importedAt,
    date: today,
    currency: legacy.currency,
    days,
    currentOwnedByImporter,
    observedAfterImport: roundMoney(existing.observed),
    lastObservationAt: existing.lastObservation?.at ?? now.getTime(),
  };
  existing.imports ||= {};
  if (JSON.stringify(existing.imports[MARKER] || null) !== JSON.stringify(marker)) {
    existing.imports[MARKER] = marker;
    report.changed = true;
  }

  if (report.changed && !dryRun) {
    const backup = backupLedger(ledgerFile, path.join(targetDir, 'legacy-current-whale', 'backups'), now);
    if (backup) report.backup = backup;
    writeJson(ledgerFile, existing);
    const reportFile = path.join(targetDir, 'legacy-current-whale', 'import-report.json');
    writeJson(reportFile, {
      version: 1,
      sourceSha256: legacy.sourceSha256,
      importedAt,
      scope,
      currency: legacy.currency,
      importedDays: Object.keys(days).length,
      source: SOURCE,
    });
  }
  return report;
}

function parseArgs(argv) {
  const result = { dryRun: false, json: false };
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (argument === '--dry-run') result.dryRun = true;
    else if (argument === '--json') result.json = true;
    else if (argument === '--source' || argument === '--target' || argument === '--codex-home') {
      const value = argv[++index];
      if (!value) throw new Error(`${argument} 缺少路径`);
      result[argument.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = path.resolve(value);
    } else throw new Error(`未知参数：${argument}`);
  }
  return result;
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isEntrypoint) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const report = importCurrentLedger({
      ...(args.source ? { sourceDir: args.source } : {}),
      ...(args.target ? { targetDir: args.target } : {}),
      ...(args.codexHome ? { codexHome: args.codexHome } : {}),
      dryRun: args.dryRun,
    });
    if (args.json) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    else {
      process.stdout.write(`${report.dryRun ? '预演' : '导入'}${report.changed ? '完成' : '无需修改'}：${report.ledgerFile}\n`);
      process.stdout.write(`导入历史 ${report.importedDays} 天，今日 ${report.importedCurrent}，增量 ${report.addedCurrentDelta}\n`);
      if (report.skippedExisting.length) process.stdout.write(`保留新账本已有数据：${report.skippedExisting.join('、')}\n`);
    }
  } catch (error) {
    process.stderr.write(`账本导入失败：${error.message}\n`);
    process.exitCode = 1;
  }
}
