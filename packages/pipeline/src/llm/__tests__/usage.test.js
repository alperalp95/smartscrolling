import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { parseOpenAiChatResponse } from '../providers/openai-compatible.js';
import {
  createFileUsageStore,
  createMemoryUsageStore,
  createUsageTracker,
  utcDayKey,
} from '../usage.js';
import { DEFAULT_USAGE_DIR } from '../usage.js';
import { realConfig } from './helpers.js';

const NOW = Date.parse('2026-11-20T10:00:00Z');

test('utcDayKey UTC gününü verir', () => {
  assert.equal(utcDayKey(Date.parse('2026-11-20T23:59:59Z')), '2026-11-20');
  assert.equal(utcDayKey(new Date('2026-11-21T00:00:00Z')), '2026-11-21');
});

test('varsayılan dosya dizini packages/pipeline/.cache', () => {
  assert.equal(path.basename(DEFAULT_USAGE_DIR), '.cache');
  assert.equal(path.basename(path.dirname(DEFAULT_USAGE_DIR)), 'pipeline');
});

test('tracker: token sınırı %90’da durdurur, Neuron tahmini yapar', async () => {
  const { providers } = realConfig();
  const tracker = createUsageTracker({
    providers,
    store: createMemoryUsageStore(),
    now: () => NOW,
  });

  await tracker.record('groq', 'openai/gpt-oss-120b', { inputTokens: 100000, outputTokens: 79999 });
  assert.equal((await tracker.check('groq', 'openai/gpt-oss-120b')).allowed, true);
  await tracker.record('groq', 'openai/gpt-oss-120b', { inputTokens: 1, outputTokens: 0 });
  const blocked = await tracker.check('groq', 'openai/gpt-oss-120b');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.detail.metric, 'tokens');
  // Diğer Groq modeli etkilenmez (limit model başına)
  assert.equal((await tracker.check('groq', 'openai/gpt-oss-20b')).allowed, true);

  const n = await tracker.record('cloudflare', '@cf/baai/bge-m3', { inputTokens: 1_000_000 });
  assert.equal(n, 1075);
  assert.equal(tracker.estimateNeurons('cloudflare', '@cf/bilinmeyen', 1_000_000, 0), 40909);
  assert.equal(tracker.estimateNeurons('groq', 'x', 10, 10), undefined);
});

test('tracker: eşzamanlı kayıtlar kaybolmaz', async () => {
  const { providers } = realConfig();
  const store = createMemoryUsageStore();
  const tracker = createUsageTracker({ providers, store, now: () => NOW });
  await Promise.all(
    Array.from({ length: 5 }, () =>
      tracker.record('groq', 'openai/gpt-oss-20b', { inputTokens: 10, outputTokens: 10 }),
    ),
  );
  const snap = await tracker.snapshot();
  assert.equal(snap.providers.groq.models['openai/gpt-oss-20b'].requests, 5);
  assert.equal(
    (await store.load('2026-11-20')).providers.groq.models['openai/gpt-oss-20b'].tokens,
    100,
  );
});

test('dosya store: .cache/llm-usage-YYYY-MM-DD.json yazar ve geri okur', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'llm-usage-'));
  try {
    const { providers } = realConfig();
    const store = createFileUsageStore({ dir });
    const tracker = createUsageTracker({ providers, store, now: () => NOW });
    await tracker.record('groq', 'qwen/qwen3.8-27b', { inputTokens: 10, outputTokens: 5 });

    const file = path.join(dir, 'llm-usage-2026-11-20.json');
    const saved = JSON.parse(await readFile(file, 'utf8'));
    assert.equal(saved.date, '2026-11-20');
    assert.equal(saved.providers.groq.models['qwen/qwen3.8-27b'].tokens, 15);

    // Yeni süreç gibi: aynı dosyadan devam eder
    const tracker2 = createUsageTracker({
      providers,
      store: createFileUsageStore({ dir }),
      now: () => NOW,
    });
    await tracker2.record('groq', 'qwen/qwen3.8-27b', { inputTokens: 1, outputTokens: 1 });
    const snap = await tracker2.snapshot();
    assert.equal(snap.providers.groq.models['qwen/qwen3.8-27b'].requests, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

const chatBody = (usage) => ({
  choices: [{ message: { content: 'merhaba' }, finish_reason: 'stop' }],
  usage,
});

test('parseOpenAiChatResponse: önbellekten gelen prompt token sayısını okur', () => {
  const out = parseOpenAiChatResponse(
    chatBody({
      prompt_tokens: 2400,
      completion_tokens: 300,
      prompt_tokens_details: { cached_tokens: 1400 },
    }),
  );
  assert.deepEqual(out.usage, { inputTokens: 2400, outputTokens: 300, cachedTokens: 1400 });
});

test('parseOpenAiChatResponse: prompt_tokens_details yoksa cachedTokens 0', () => {
  const out = parseOpenAiChatResponse(chatBody({ prompt_tokens: 10, completion_tokens: 5 }));
  assert.deepEqual(out.usage, { inputTokens: 10, outputTokens: 5, cachedTokens: 0 });
});

test('parseOpenAiChatResponse: input_tokens_details varyantını da okur', () => {
  const out = parseOpenAiChatResponse(
    chatBody({
      input_tokens: 500,
      output_tokens: 20,
      input_tokens_details: { cached_tokens: 300 },
    }),
  );
  assert.deepEqual(out.usage, { inputTokens: 500, outputTokens: 20, cachedTokens: 300 });
});

test('tracker: cachedTokens model kovasında ham toplanır; Groq’ta bütçeye sayılmaz', async () => {
  const { providers } = realConfig();
  const tracker = createUsageTracker({
    providers,
    store: createMemoryUsageStore(),
    now: () => NOW,
  });
  await tracker.record('groq', 'openai/gpt-oss-120b', {
    inputTokens: 2400,
    outputTokens: 300,
    cachedTokens: 1400,
  });
  const m = (await tracker.snapshot()).providers.groq.models['openai/gpt-oss-120b'];
  assert.equal(m.tokens, 1300);
  assert.equal(m.inputTokens, 2400);
  assert.equal(m.cachedInputTokens, 1400);
});

test('tracker: eski kayıtta cachedInputTokens alanı yoksa hata vermez ve 0 sayılır', async () => {
  const { providers } = realConfig();
  const legacy = {
    date: '2026-11-20',
    providers: {
      groq: {
        requests: 1,
        tokens: 100,
        neurons: 0,
        exhausted: false,
        models: {
          'openai/gpt-oss-120b': {
            requests: 1,
            inputTokens: 80,
            outputTokens: 20,
            tokens: 100,
            neurons: 0,
            exhausted: false,
          },
        },
      },
    },
  };
  const tracker = createUsageTracker({
    providers,
    store: createMemoryUsageStore({ '2026-11-20': legacy }),
    now: () => NOW,
  });
  await tracker.record('groq', 'openai/gpt-oss-120b', { inputTokens: 10, outputTokens: 10 });
  let m = (await tracker.snapshot()).providers.groq.models['openai/gpt-oss-120b'];
  assert.equal(m.cachedInputTokens, 0);
  assert.equal(m.tokens, 120);
  await tracker.record('groq', 'openai/gpt-oss-120b', {
    inputTokens: 10,
    outputTokens: 0,
    cachedTokens: 6,
  });
  m = (await tracker.snapshot()).providers.groq.models['openai/gpt-oss-120b'];
  assert.equal(m.cachedInputTokens, 6);
  assert.equal(m.tokens, 124);
});

const GROQ_LIMITS = {
  groq: {
    cachedTokensCountTowardLimits: false,
    stopAtPercent: 90,
    dailyLimits: { perModel: { tokens: 1000 } },
  },
  gemini: { stopAtPercent: 90, dailyLimits: { perModel: { tokens: 1000 } } },
};

test('record: groq önbellek tokenları bütçeden düşülür, ham alanlar korunur', async () => {
  const tracker = createUsageTracker({
    providers: GROQ_LIMITS,
    store: createMemoryUsageStore(),
    now: () => NOW,
  });
  await tracker.record('groq', 'm', { inputTokens: 1000, outputTokens: 200, cachedTokens: 600 });
  const g = (await tracker.snapshot()).providers.groq;
  assert.equal(g.models.m.tokens, 600);
  assert.equal(g.tokens, 600);
  assert.equal(g.models.m.inputTokens, 1000);
  assert.equal(g.models.m.cachedInputTokens, 600);
});

test('record: alan yoksa (gemini) önbellek düşülmez', async () => {
  const tracker = createUsageTracker({
    providers: GROQ_LIMITS,
    store: createMemoryUsageStore(),
    now: () => NOW,
  });
  await tracker.record('gemini', 'm', { inputTokens: 1000, outputTokens: 200, cachedTokens: 600 });
  assert.equal((await tracker.snapshot()).providers.gemini.models.m.tokens, 1200);
});

test('record: cached > input+output tokens artışını 0 altına düşürmez', async () => {
  const tracker = createUsageTracker({
    providers: GROQ_LIMITS,
    store: createMemoryUsageStore(),
    now: () => NOW,
  });
  await tracker.record('groq', 'm', { inputTokens: 100, outputTokens: 50, cachedTokens: 900 });
  assert.equal((await tracker.snapshot()).providers.groq.models.m.tokens, 0);
});

test('check: önbellek düşülmüş toplam eşik altındaysa allowed', async () => {
  const tracker = createUsageTracker({
    providers: GROQ_LIMITS,
    store: createMemoryUsageStore(),
    now: () => NOW,
  });
  // Ham 1200 >= 900 eşiği; sayılan 600 < 900.
  await tracker.record('groq', 'm', { inputTokens: 1000, outputTokens: 200, cachedTokens: 600 });
  assert.equal((await tracker.check('groq', 'm')).allowed, true);
  await tracker.record('gemini', 'm', { inputTokens: 1000, outputTokens: 200, cachedTokens: 600 });
  assert.equal((await tracker.check('gemini', 'm')).allowed, false);
});

test('check: üye stopAtPercent sağlayıcı değerinin yerine geçer', async () => {
  const providers = {
    cloudflare: { stopAtPercent: 90, dailyLimits: { provider: { neurons: 10000 } } },
  };
  const tracker = createUsageTracker({
    providers,
    store: createMemoryUsageStore(),
    now: () => NOW,
  });
  await tracker.record('cloudflare', 'm', { neurons: 8700 });
  assert.equal((await tracker.check('cloudflare', 'm')).allowed, true);
  const r = await tracker.check('cloudflare', 'm', { stopAtPercent: 85 });
  assert.equal(r.allowed, false);
  assert.equal(r.reason, 'budget');
  assert.equal(r.detail.scope, 'provider');
});
