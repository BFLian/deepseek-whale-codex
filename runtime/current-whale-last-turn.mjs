import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Compatibility implementation carried over from the current Windows port.
// It deliberately does not write to the old widget data directory.
const BASE_PRICE = { hit: [0.02, 0.04], miss: [1, 2], output: [4, 8] };
const PRO_PRICE = { hit: [0.15, 0.3], miss: [4.5, 9], output: [13.5, 27] };
const PRICING = [
  { match: /reasoner|pro/i, price: PRO_PRICE },
  { match: /.*/, price: BASE_PRICE },
];

function priceFor(model) {
  const name = String(model ?? '');
  for (const entry of PRICING) if (entry.match.test(name)) return entry.price;
  return BASE_PRICE;
}

export function isPeakTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const pick = type => parts.find(part => part.type === type)?.value ?? '';
  const weekday = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[pick('weekday')];
  if (!weekday || weekday >= 6) return false;
  const minutes = (Number(pick('hour')) % 24) * 60 + Number(pick('minute'));
  return (minutes >= 540 && minutes < 720) || (minutes >= 840 && minutes < 1080);
}

export function costOf({ model, hit = 0, miss = 0, output = 0, at = new Date().toISOString() }) {
  const price = priceFor(model);
  const index = isPeakTime(at) ? 1 : 0;
  return (hit * price.hit[index] + miss * price.miss[index] + output * price.output[index]) / 1_000_000;
}

export function tokenAggregate(usage) {
  if (!usage) return null;
  const input = Number(usage.input_tokens);
  const cached = Number(usage.cached_input_tokens);
  if (!Number.isFinite(input) || !Number.isFinite(cached) || input <= 0) return null;
  const clamped = Math.min(Math.max(cached, 0), input);
  return {
    input,
    cached: clamped,
    miss: input - clamped,
    output: Number(usage.output_tokens ?? 0),
    reasoning: Number(usage.reasoning_output_tokens ?? 0),
    rate: (100 * clamped) / input,
  };
}

function sessionsRoot(codexHome) {
  return path.join(path.resolve(codexHome), 'sessions');
}

function walkRollouts(root, output = []) {
  let entries;
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return output;
  }
  for (const entry of entries) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) walkRollouts(full, output);
    else if (entry.isFile() && /^rollout-.*\.jsonl$/i.test(entry.name)) output.push(full);
  }
  return output;
}

function activeThreadIds(codexHome) {
  try {
    return fs.readdirSync(path.join(codexHome, 'thread-writer-locks'))
      .filter(name => name.endsWith('.lock') && !name.startsWith('.'))
      .map(name => name.slice(0, -'.lock'.length))
      .filter(Boolean);
  } catch {
    return [];
  }
}

function threadIdOfFile(file) {
  const match = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/.exec(path.basename(file));
  return match ? match[1] : null;
}

function parseEvents(text) {
  const events = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      events.push(JSON.parse(trimmed));
    } catch {
      // A live rollout can end in a partially written line.
    }
  }
  return events;
}

export function readCurrentWhaleLastTurn({ codexHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex') } = {}) {
  const files = walkRollouts(sessionsRoot(codexHome));
  if (!files.length) return null;
  files.sort((left, right) => fs.statSync(right).mtimeMs - fs.statSync(left).mtimeMs);
  const active = activeThreadIds(codexHome);
  let best = null;

  for (const file of files.slice(0, 6)) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    let liveModel = null;
    let latest = null;
    const events = parseEvents(text);
    for (const event of events) {
      if (event?.type === 'turn_context' && event.payload?.model) liveModel = event.payload.model;
      else if (event?.type === 'session_meta') liveModel = event.payload?.base_instructions?.provenance?.model ?? liveModel;
      else if (event?.type === 'token_usage_record') latest = { event, model: liveModel };
    }
    if (!latest) continue;
    const payload = latest.event.payload ?? {};
    const threadId = payload.thread_id ?? threadIdOfFile(file);
    const candidate = {
      file,
      model: latest.model,
      ts: latest.event.timestamp,
      turn: payload.turn_id ?? null,
      threadId,
      turnAgg: tokenAggregate(payload.turn_token_usage),
      threadAgg: tokenAggregate(payload.thread_token_usage),
      isActive: Boolean(threadId && active.includes(threadId)),
      events,
    };
    if (!best || candidate.isActive && !best.isActive ||
        candidate.isActive === best.isActive && Date.parse(candidate.ts) > Date.parse(best.ts)) best = candidate;
  }
  if (!best) return null;

  const sum = { hit: 0, miss: 0, output: 0 };
  let count = 0;
  for (const event of best.events) {
    if (event?.type !== 'token_usage_record' || (event.payload?.turn_id ?? null) !== best.turn) continue;
    const aggregate = tokenAggregate(event.payload?.usage);
    if (!aggregate) continue;
    sum.hit += aggregate.cached;
    sum.miss += aggregate.miss;
    sum.output += aggregate.output + aggregate.reasoning;
    count += 1;
  }
  if (!count) return null;

  const totals = best.turnAgg
    ? {
        hit: best.turnAgg.cached,
        miss: best.turnAgg.miss,
        output: best.turnAgg.output + best.turnAgg.reasoning,
        rate: best.turnAgg.rate,
        source: 'turn_token_usage',
      }
    : {
        ...sum,
        rate: sum.hit + sum.miss > 0 ? (100 * sum.hit) / (sum.hit + sum.miss) : null,
        source: 'sum(usage)',
      };

  return {
    ok: true,
    turn: best.turn,
    amount: Number(costOf({
      model: best.model,
      hit: totals.hit,
      miss: totals.miss,
      output: totals.output,
      at: best.ts,
    }).toFixed(6)),
    model: best.model,
    tokens: { hit: totals.hit, miss: totals.miss, output: totals.output },
    cacheHitRate: totals.rate === null ? null : Number(totals.rate.toFixed(2)),
    threadCacheHitRate: best.threadAgg ? Number(best.threadAgg.rate.toFixed(2)) : null,
    rateSource: totals.source,
    threadId: best.threadId,
    isActiveThread: best.isActive,
    ts: best.ts,
  };
}
