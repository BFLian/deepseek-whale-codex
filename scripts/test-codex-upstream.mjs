#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// These files assert behavior of the Codex-Whale custom frontend replaced in
// v0.5.0 by the verbatim MeteorNOX 0.4.3 frontend. Keep them in-tree as history.
const legacyFrontendOnly = new Set([
  'anchor-visibility.test.mjs',
  'audio-crop-lifecycle.test.mjs',
  'audio-gesture.test.mjs',
  'balance-view-ui.test.mjs',
  'bubble-editor-session.test.mjs',
  'bubble-queue-ownership.test.mjs',
  'bubble-shared-navigation.test.mjs',
  'click-geometry.test.mjs',
  'drag-cancellation.test.mjs',
  'menu-hover.test.mjs',
  'position-interaction.test.mjs',
  'round-monitor.test.mjs',
  'round-settlement.test.mjs',
  'subscription-bubble-refresh.test.mjs',
  'subscription-turn-notice.test.mjs',
  'task-audio.test.mjs',
  'widget-integrity.test.mjs',
]);

function run(args) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, PSExecutionPolicyPreference: 'Bypass' },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

const tests = fs.readdirSync(path.join(root, 'tests'))
  .filter(name => name.endsWith('.test.mjs') && !legacyFrontendOnly.has(name))
  .sort()
  .map(name => path.join('tests', name));

run(['--test', ...tests]);
run(['tools/ci-audit-selftest.mjs']);
run(['tools/z-layer-audit.mjs']);
