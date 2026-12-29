#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const USAGE_URL = 'https://platform.deepseek.com/usage';

function defaultSource() {
  return path.join(os.homedir(), '.deepseek-whale');
}

function defaultTarget(env = process.env) {
  return path.join(path.resolve(env.CODEX_HOME || path.join(os.homedir(), '.codex')), 'whale-widget');
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function atomicWriteJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(temporary, file);
}

function numberIn(value, fallback, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

function normalizeAccelerator(value) {
  const input = String(value || '').trim();
  if (!input) return { enabled: false, accelerator: 'Control+Alt+W' };
  const tokens = input.split('+').map(token => token.trim()).filter(Boolean);
  const key = tokens.pop();
  const modifiers = tokens.map(token => {
    const lower = token.toLowerCase();
    if (lower === 'ctrl' || lower === 'control') return 'Control';
    if (lower === 'alt') return 'Alt';
    if (lower === 'shift') return 'Shift';
    if (lower === 'win' || lower === 'super') return 'Super';
    return null;
  });
  if (!key || modifiers.some(modifier => modifier === null)) return { enabled: false, accelerator: 'Control+Alt+W' };
  const ordered = ['Control', 'Super', 'Alt', 'Shift'].filter(modifier => modifiers.includes(modifier));
  return { enabled: true, accelerator: [...ordered, key.toUpperCase()].join('+') };
}

export function buildCompatibilityProfile(currentConfig, sourceFile, now = new Date(), { startHidden = false } = {}) {
  if (!currentConfig || typeof currentConfig !== 'object' || Array.isArray(currentConfig)) throw new Error('旧版配置格式无效');
  const scale = numberIn(currentConfig.scale, 1, 0.6, 2.5);
  const volume = numberIn(currentConfig.vol, 0.9, 0, 1);
  const closeSeconds = numberIn(currentConfig.turnCostCloseSec, 5, 0, 3600);
  const soundSet = typeof currentConfig.soundSet === 'string' && currentConfig.soundSet.trim()
    ? currentConfig.soundSet.trim().slice(0, 80) : 'duck';
  const hotkey = normalizeAccelerator(currentConfig.quitHotkey);
  const fingerprint = crypto.createHash('sha256').update(fs.readFileSync(sourceFile)).digest('hex');
  const localProfile = {
    version: 1,
    directUsageOnContextMenu: true,
    usageUrl: USAGE_URL,
    menuButtonHidden: true,
    fixedBottomRight: true,
    showDockHandle: true,
    animatedBubble: true,
    threeClickBubbleCycle: true,
  };
  return {
    size: {
      scale,
      sound: currentConfig.sound !== false,
      vol: volume,
      soundSet,
      usageMode: 'ledger',
      bubbleOn: currentConfig.bubbleOn !== false,
      pressOn: currentConfig.sound !== false,
      turnCostOn: currentConfig.turnCostOn !== false,
      turnCostCloseMs: Math.round(closeSeconds * 1000),
      scrollGapOn: false,
      scrollGapPx: 17,
      menuBtnHide: true,
      codexStatsOn: true,
      updatedAt: now.toISOString(),
    },
    hotkeys: {
      version: 1,
      enabled: hotkey.enabled,
      accelerator: hotkey.accelerator,
    },
    uiState: {
      'dshw-pos': JSON.stringify({ v: 2, hAnchor: 'right', hDist: 0, vAnchor: 'bottom', vDist: 0 }),
      'dshw-v-local-profile': JSON.stringify(localProfile),
    },
    localCompat: {
      version: 1,
      profile: 'current-whale-v1',
      // Codex companion v0.3.1+: show with Codex by default. The hotkey remains
      // a temporary show/hide control; legacy startHidden is opt-in only.
      startHidden: startHidden === true,
      directUsageOnContextMenu: true,
      usageUrl: USAGE_URL,
      menuButtonHidden: true,
      hideTray: true,
      sourceConfigSha256: fingerprint,
      migratedAt: now.toISOString(),
    },
  };
}

export function migrateCurrentWhale({ sourceDir = defaultSource(), targetDir = defaultTarget(), force = false, dryRun = false, now = new Date(), startHidden = false } = {}) {
  const sourceConfigFile = path.join(sourceDir, 'config.json');
  if (!fs.existsSync(sourceConfigFile)) throw new Error(`找不到旧版配置：${sourceConfigFile}`);
  const profile = buildCompatibilityProfile(readJson(sourceConfigFile), sourceConfigFile, now, { startHidden });
  const planned = [
    ['.dshw-size.json', profile.size],
    ['hotkey-settings.json', profile.hotkeys],
    ['ui-state.json', profile.uiState],
    ['local-compat.json', profile.localCompat],
  ];
  const report = { ok: true, dryRun, sourceDir, targetDir, written: [], skipped: [], preservedLegacy: [] };
  for (const [name, value] of planned) {
    const file = path.join(targetDir, name);
    if (fs.existsSync(file) && !force) {
      report.skipped.push(name);
      continue;
    }
    report.written.push(name);
    if (!dryRun) atomicWriteJson(file, value);
  }

  // Keep a private, inactive copy of the old approximate ledger for a later
  // explicit migration. Never feed it into the active Codex ledger implicitly.
  for (const name of ['usage.json', 'last-turn.json']) {
    const source = path.join(sourceDir, name);
    const target = path.join(targetDir, 'legacy-current-whale', name);
    if (!fs.existsSync(source)) continue;
    if (fs.existsSync(target) && !force) {
      report.skipped.push(`legacy-current-whale/${name}`);
      continue;
    }
    report.written.push(`legacy-current-whale/${name}`);
    report.preservedLegacy.push(name);
    if (!dryRun) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(source, target);
    }
  }
  return report;
}

function parseArgs(argv) {
  const result = { force: false, dryRun: false, json: false };
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (argument === '--force') result.force = true;
    else if (argument === '--start-hidden') result.startHidden = true;
    else if (argument === '--dry-run') result.dryRun = true;
    else if (argument === '--json') result.json = true;
    else if (argument === '--source' || argument === '--target') {
      const value = argv[++index];
      if (!value) throw new Error(`${argument} 缺少路径`);
      result[argument.slice(2)] = path.resolve(value);
    } else throw new Error(`未知参数：${argument}`);
  }
  return result;
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isEntrypoint) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const report = migrateCurrentWhale({
      ...(args.source ? { sourceDir: args.source } : {}),
      ...(args.target ? { targetDir: args.target } : {}),
      force: args.force,
      dryRun: args.dryRun,
      startHidden: args.startHidden === true,
    });
    if (args.json) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    else {
      process.stdout.write(`${report.dryRun ? '预演' : '迁移'}完成：写入 ${report.written.length} 项，跳过 ${report.skipped.length} 项\n`);
      process.stdout.write(`目标：${report.targetDir}\n`);
      if (report.skipped.length) process.stdout.write(`已有文件未覆盖：${report.skipped.join('、')}\n`);
    }
  } catch (error) {
    process.stderr.write(`迁移失败：${error.message}\n`);
    process.exitCode = 1;
  }
}
