import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { migrateCurrentWhale, USAGE_URL } from '../scripts/localize-current-whale.mjs';
import { readCurrentWhaleLastTurn } from '../runtime/current-whale-last-turn.mjs';

const require = createRequire(import.meta.url);
const { shouldStartHidden } = require('../desktop/local-compat.cjs');

function temporaryDirectory(t, prefix) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('current whale profile preserves hotkey, scale, sound and minimal corner behavior while showing with Codex', t => {
  const root = temporaryDirectory(t, 'whale-compat-profile-');
  const source = path.join(root, 'source');
  const target = path.join(root, 'target');
  fs.mkdirSync(source, { recursive: true });
  fs.writeFileSync(path.join(source, 'config.json'), JSON.stringify({
    apiKey: 'SECRET-MUST-NOT-COPY',
    scale: 1.5,
    sound: true,
    vol: 1,
    soundSet: 'duck',
    usageMode: 'ledger',
    bubbleOn: true,
    turnCostOn: true,
    turnCostCloseSec: 5,
    startHidden: true,
    quitHotkey: 'Ctrl+Shift+Z',
  }));
  fs.writeFileSync(path.join(source, 'usage.json'), JSON.stringify({ today: '2026-12-30', todayUsage: 0.25 }));

  const report = migrateCurrentWhale({ sourceDir: source, targetDir: target, now: new Date('2026-12-30T00:00:00.000Z') });
  assert.deepEqual(report.skipped, []);
  const size = JSON.parse(fs.readFileSync(path.join(target, '.dshw-size.json'), 'utf8'));
  assert.equal(size.scale, 1.5);
  assert.equal(size.vol, 1);
  assert.equal(size.menuBtnHide, true);
  assert.equal(size.turnCostCloseMs, 5000);
  const hotkeys = JSON.parse(fs.readFileSync(path.join(target, 'hotkey-settings.json'), 'utf8'));
  assert.deepEqual(hotkeys, { version: 1, enabled: true, accelerator: 'Control+Shift+Z' });
  const compat = JSON.parse(fs.readFileSync(path.join(target, 'local-compat.json'), 'utf8'));
  assert.equal(compat.startHidden, false);
  assert.equal(compat.directUsageOnContextMenu, true);
  assert.equal(compat.usageUrl, USAGE_URL);
  assert.equal(compat.hideTray, true);
  const state = JSON.parse(fs.readFileSync(path.join(target, 'ui-state.json'), 'utf8'));
  assert.deepEqual(JSON.parse(state['dshw-pos']), { v: 2, hAnchor: 'right', hDist: 0, vAnchor: 'bottom', vDist: 0 });
  const localProfile = JSON.parse(state['dshw-v-local-profile']);
  assert.equal(localProfile.directUsageOnContextMenu, true);
  assert.equal(localProfile.fixedBottomRight, true);
  assert.equal(localProfile.animatedBubble, true);
  assert.equal(localProfile.threeClickBubbleCycle, true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(target, '.dshw-size.json'), 'utf8')).scrollGapOn, true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(target, '.dshw-size.json'), 'utf8')).scrollGapPx, 17);
  assert.equal(fs.existsSync(path.join(target, 'legacy-current-whale', 'usage.json')), true);
  for (const file of fs.readdirSync(target, { recursive: true })) {
    const full = path.join(target, file);
    if (fs.statSync(full).isFile()) assert.doesNotMatch(fs.readFileSync(full, 'utf8'), /SECRET-MUST-NOT-COPY/);
  }
});

test('start hidden remains an explicit opt-in after the v0.3.1 default change', t => {
  const root = temporaryDirectory(t, 'whale-compat-opt-in-hidden-');
  const source = path.join(root, 'source');
  const target = path.join(root, 'target');
  fs.mkdirSync(source, { recursive: true });
  fs.writeFileSync(path.join(source, 'config.json'), JSON.stringify({ scale: 1.5, startHidden: true }));
  migrateCurrentWhale({ sourceDir: source, targetDir: target, startHidden: true });
  assert.equal(JSON.parse(fs.readFileSync(path.join(target, 'local-compat.json'), 'utf8')).startHidden, true);
});

test('current whale migration is non-destructive unless force is explicit', t => {
  const root = temporaryDirectory(t, 'whale-compat-existing-');
  const source = path.join(root, 'source');
  const target = path.join(root, 'target');
  fs.mkdirSync(source, { recursive: true });
  fs.writeFileSync(path.join(source, 'config.json'), JSON.stringify({ scale: 1, quitHotkey: '' }));
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(path.join(target, '.dshw-size.json'), '{"existing":true}\n');

  const first = migrateCurrentWhale({ sourceDir: source, targetDir: target });
  assert.ok(first.skipped.includes('.dshw-size.json'));
  assert.equal(fs.readFileSync(path.join(target, '.dshw-size.json'), 'utf8'), '{"existing":true}\n');
  const second = migrateCurrentWhale({ sourceDir: source, targetDir: target, force: true });
  assert.ok(second.written.includes('.dshw-size.json'));
  assert.equal(JSON.parse(fs.readFileSync(path.join(target, '.dshw-size.json'), 'utf8')).scale, 1);
  assert.equal(JSON.parse(fs.readFileSync(path.join(target, 'hotkey-settings.json'), 'utf8')).enabled, false);
});

test('dry run reports planned files without creating the target directory', t => {
  const root = temporaryDirectory(t, 'whale-compat-dry-');
  const source = path.join(root, 'source');
  const target = path.join(root, 'target');
  fs.mkdirSync(source, { recursive: true });
  fs.writeFileSync(path.join(source, 'config.json'), JSON.stringify({ scale: 1 }));
  const report = migrateCurrentWhale({ sourceDir: source, targetDir: target, dryRun: true });
  assert.equal(report.dryRun, true);
  assert.ok(report.written.includes('.dshw-size.json'));
  assert.equal(fs.existsSync(target), false);
});

test('startup visibility only accepts the versioned compatibility profile', () => {
  assert.equal(shouldStartHidden({ version: 1, startHidden: true }), true);
  assert.equal(shouldStartHidden({ version: 1, startHidden: false }), false);
  assert.equal(shouldStartHidden({ version: 2, startHidden: true }), false);
  assert.equal(shouldStartHidden(null), false);
});

test('last-turn compatibility reads accurate turn usage and prefers the active Codex thread', t => {
  const codexHome = temporaryDirectory(t, 'whale-last-turn-');
  const firstThread = '11111111-1111-1111-1111-111111111111';
  const activeThread = '22222222-2222-2222-2222-222222222222';
  const sessions = path.join(codexHome, 'sessions', '2026', '12', '27');
  fs.mkdirSync(sessions, { recursive: true });
  fs.mkdirSync(path.join(codexHome, 'thread-writer-locks'), { recursive: true });
  const record = (thread, turn, timestamp, cached, input) => [
    { timestamp, type: 'turn_context', payload: { model: 'deepseek-flash' } },
    { timestamp, type: 'token_usage_record', payload: {
      thread_id: thread, turn_id: turn,
      usage: { input_tokens: input, cached_input_tokens: cached, output_tokens: 50, reasoning_output_tokens: 10 },
      turn_token_usage: { input_tokens: input, cached_input_tokens: cached, output_tokens: 100, reasoning_output_tokens: 50 },
      thread_token_usage: { input_tokens: 2000, cached_input_tokens: 1600, output_tokens: 200 },
    } },
  ].map(line => JSON.stringify(line)).join('\n') + '\n';
  fs.writeFileSync(path.join(sessions, `rollout-2026-12-27T00-00-00-${firstThread}.jsonl`),
    record(firstThread, 'older-turn', '2026-12-27T01:00:00.000Z', 500, 1000));
  fs.writeFileSync(path.join(sessions, `rollout-2026-12-27T00-00-01-${activeThread}.jsonl`),
    record(activeThread, 'active-turn', '2026-12-27T00:30:00.000Z', 900, 1000));
  fs.writeFileSync(path.join(codexHome, 'thread-writer-locks', `${activeThread}.lock`), '');

  const result = readCurrentWhaleLastTurn({ codexHome });
  assert.equal(result.turn, 'active-turn');
  assert.equal(result.threadId, activeThread);
  assert.equal(result.isActiveThread, true);
  assert.deepEqual(result.tokens, { hit: 900, miss: 100, output: 150 });
  assert.equal(result.cacheHitRate, 90);
  assert.equal(result.threadCacheHitRate, 80);
  assert.equal(result.rateSource, 'turn_token_usage');
  assert.equal(result.amount, 0.000718);
});
