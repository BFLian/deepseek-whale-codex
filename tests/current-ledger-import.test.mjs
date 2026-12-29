import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { importCurrentLedger } from '../scripts/import-current-ledger.mjs';

const ACCOUNT = 'a'.repeat(24);
const SCOPE = ACCOUNT + '-CNY';

function fixture(t, usage, now = new Date('2026-12-30T02:00:00.000Z')) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'whale-ledger-import-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const sourceDir = path.join(root, 'source');
  const targetDir = path.join(root, 'target');
  fs.mkdirSync(sourceDir, { recursive: true });
  const sourceFile = path.join(sourceDir, 'usage.json');
  fs.writeFileSync(sourceFile, JSON.stringify(usage));
  const ledgerFile = path.join(targetDir, 'ledgers', SCOPE + '.json');
  const options = { sourceDir, targetDir, accountId: ACCOUNT, now };
  return {
    root,
    sourceFile,
    targetDir,
    ledgerFile,
    options,
    writeUsage(value) {
      fs.writeFileSync(sourceFile, JSON.stringify(value));
    },
    readLedger() {
      return JSON.parse(fs.readFileSync(ledgerFile, 'utf8'));
    },
    writeLedger(value) {
      fs.mkdirSync(path.dirname(ledgerFile), { recursive: true });
      fs.writeFileSync(ledgerFile, JSON.stringify(value));
    },
  };
}

test('imports legacy daily totals and current-day observation into the matching CNY scope', t => {
  const data = fixture(t, {
    date: '2026-12-30',
    lastBalance: 7.85,
    lastCurrency: 'CNY',
    todayUsage: 1.380000000000001,
    history: [{ date: '2026-12-28', usage: 2.039999999999999 }, { date: '2026-12-29', usage: 1.209999999999999 }],
  });
  const report = importCurrentLedger(data.options);
  assert.equal(report.changed, true);
  assert.equal(report.importedDays, 2);
  assert.equal(report.importedCurrent, 1.38);
  const ledger = data.readLedger();
  assert.equal(ledger.date, '2026-12-30');
  assert.equal(ledger.observed, 1.38);
  assert.equal(ledger.history['2026-12-28'].total, 2.04);
  assert.equal(ledger.history['2026-12-29'].total, 1.21);
  assert.equal(ledger.history['2026-12-28'].source, 'current-whale-approximation-v1');
  assert.deepEqual(ledger.lastObservation, { balance: 7.85, used: null, at: data.options.now.getTime() });
  assert.equal(ledger.imports.currentWhaleApproximateV1.currentOwnedByImporter, true);
  assert.equal(fs.existsSync(path.join(data.targetDir, 'legacy-current-whale', 'import-report.json')), true);
});

test('repeated import is idempotent and only adds the new legacy current-day delta while upstream has not observed', t => {
  const usage = { date: '2026-12-30', lastBalance: 7.85, lastCurrency: 'CNY', todayUsage: 1.38, history: [] };
  const data = fixture(t, usage);
  importCurrentLedger(data.options);
  const unchanged = importCurrentLedger(data.options);
  assert.equal(unchanged.changed, false);
  assert.equal(data.readLedger().observed, 1.38);

  data.writeUsage({ ...usage, lastBalance: 7.73, todayUsage: 1.5 });
  const later = new Date('2026-12-30T02:01:00.000Z');
  const delta = importCurrentLedger({ ...data.options, now: later });
  assert.equal(delta.addedCurrentDelta, 0.12);
  assert.equal(data.readLedger().observed, 1.5);
  assert.equal(data.readLedger().lastObservation.balance, 7.73);
});

test('real Codex observations take precedence and stop future legacy current-day deltas', t => {
  const usage = { date: '2026-12-30', lastBalance: 7.85, lastCurrency: 'CNY', todayUsage: 1.38, history: [] };
  const data = fixture(t, usage);
  const realAt = data.options.now.getTime() - 1000;
  data.writeLedger({
    version: 1,
    date: '2026-12-30',
    observed: 0.5,
    observedExact: '0.5',
    firstObservation: realAt,
    lastObservation: { balance: 8.73, used: null, at: realAt },
    history: {},
    events: [],
  });
  const report = importCurrentLedger(data.options);
  assert.equal(report.importedCurrent, 0);
  assert.ok(report.skippedExisting.includes('2026-12-30'));
  assert.equal(data.readLedger().observed, 0.5);
  assert.equal(data.readLedger().imports.currentWhaleApproximateV1.currentOwnedByImporter, false);

  data.writeUsage({ ...usage, todayUsage: 1.8 });
  const later = importCurrentLedger({ ...data.options, now: new Date('2026-12-30T02:01:00.000Z') });
  assert.equal(later.addedCurrentDelta, 0);
  assert.equal(later.supersededCurrent, true);
  assert.equal(data.readLedger().observed, 0.5);
});

test('a legacy current day becomes history when the import happens on a later date', t => {
  const data = fixture(t, {
    date: '2026-12-29', lastBalance: 9.05, lastCurrency: 'CNY', todayUsage: 1.21,
    history: [{ date: '2026-12-28', usage: 2.04 }],
  }, new Date('2026-12-30T02:00:00.000Z'));
  const report = importCurrentLedger(data.options);
  assert.equal(report.importedCurrent, 0);
  const ledger = data.readLedger();
  assert.equal(ledger.date, '2026-12-30');
  assert.equal(ledger.observed, 0);
  assert.equal(ledger.history['2026-12-29'].total, 1.21);
  assert.equal(ledger.history['2026-12-28'].total, 2.04);
});

test('dry run and existing-file backup are non-destructive', t => {
  const data = fixture(t, { date: '2026-12-30', lastCurrency: 'CNY', todayUsage: 1, history: [] });
  const dry = importCurrentLedger({ ...data.options, dryRun: true });
  assert.equal(dry.changed, true);
  assert.equal(fs.existsSync(data.ledgerFile), false);
  data.writeLedger({ version: 1, date: '2026-12-29', observed: 3, history: { '2026-12-27': { total: 9 } }, events: [] });
  const actual = importCurrentLedger(data.options);
  assert.ok(actual.backup && fs.existsSync(actual.backup));
  assert.equal(JSON.parse(fs.readFileSync(actual.backup, 'utf8')).observed, 3);
});
