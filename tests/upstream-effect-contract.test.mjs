import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { DEFAULT_API_ITEMS } from '../lib/bubble-defaults.mjs';

test('v0.5 frontend is the verbatim MeteorNOX 0.4.3 script with only the Codex auto-start patch', () => {
  const source = fs.readFileSync(new URL('../assets/whale-widget.js', import.meta.url));
  const text = source.toString('utf8');
  assert.match(text, /Codex companion port: this page is already the dedicated transparent widget/);
  assert.equal(crypto.createHash('sha256').update(source).digest('hex'), '25e8fb227b3cdede0080d8d54223d800bf168ee9e6807de3e4558dd60cd19724');
});

test('upstream default first bubble keeps balance, today, peak badge and peak countdown', () => {
  const first = DEFAULT_API_ITEMS[0].modules;
  assert.deepEqual(first.map(module => module.type), ['text', 'balance', 'today', 'peak', 'peak']);
  assert.equal(first[0].text, 'DeepSeek 余额');
  assert.equal(first[2].tpl, '今日已用 {expense_ds}');
  assert.equal(first[3].peakStyle, 'mini');
  assert.equal(first[4].peakStyle, 'count');
});

test('Codex dispatcher provides every route called by the upstream frontend', () => {
  const frontend = fs.readFileSync(new URL('../assets/whale-widget.js', import.meta.url), 'utf8');
  const host = fs.readFileSync(new URL('../lib/widget-host.mjs', import.meta.url), 'utf8') +
    fs.readFileSync(new URL('../runtime/dispatcher.mjs', import.meta.url), 'utf8');
  const called = [...new Set([...frontend.matchAll(/['"`](\/dsh-whale\/[A-Za-z0-9_.-]+)/g)].map(match => match[1]))];
  const mapped = new Set(called.map(route => route === '/dsh-whale/audio-fragment' ? '/dsh-whale/audio-fragment.wav' :
    route === '/dsh-whale/sound' ? '/dsh-whale/sound/press.mp3' : route));
  const missing = [...mapped].filter(route => !host.includes("'" + route + "'") && !host.includes('"' + route + '"'));
  assert.deepEqual(missing, []);
});
