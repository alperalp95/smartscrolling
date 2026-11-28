import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoFixDraft, fixTitleCase, trimSentences } from '../write-autofix.js';
import { writeWithRules, writingLimits } from '../write.js';
import { GOOD_CARD, fakeLlm } from './helpers.js';

test('fixTitleCase: özel adlar kalır, diğer kelimeler küçülür, İ -> i', () => {
  assert.equal(
    fixTitleCase('Michael Jackson Bart İçin Bir Numara Single Yazdı', {
      sources: ['Michael Jackson wrote a single for Bart'],
    }),
    'Michael Jackson Bart için bir numara single yazdı',
  );
});

test("fixTitleCase: kısaltma ve ekli özel ad (Ay'a) korunur", () => {
  assert.equal(
    fixTitleCase("NASA Uydusu Ay'a Ulaştı Ve Geri Döndü", {
      sources: ['The probe reached Ay today'],
    }),
    "NASA uydusu Ay'a ulaştı ve geri döndü",
  );
});

test('fixTitleCase: title case değilse aynen döner', () => {
  const t = 'Ahtapotun tam üç kalbi var';
  assert.equal(fixTitleCase(t, { sources: [] }), t);
});

test('trimSentences: fazla cümleyi keser, kısaltmada bölmez', () => {
  assert.equal(
    trimSentences('A bir. B iki. C üç. D dört. E beş. F altı.', 5),
    'A bir. B iki. C üç. D dört. E beş.',
  );
  const s = 'Dr. Ali geldi. J. Smith gitti.';
  assert.equal(trimSentences(s, 2), s);
  assert.equal(trimSentences('Bir. İki. Üç.', 5), 'Bir. İki. Üç.');
});

test('autoFixDraft: girdiyi değiştirmez, fixes listeler', () => {
  const draft = Object.freeze({
    title: 'Ahtapotun Tam Üç Kalbi Var Gerçekten',
    content: 'A bir. B iki. C üç. D dört. E beş. F altı.',
  });
  const r = autoFixDraft(draft, { hook: 'x', support: 'y', limits: { maxSentences: 5 } });
  assert.deepEqual(r.fixes, ['title_case', 'trim_sentences']);
  assert.equal(r.draft.title, 'Ahtapotun tam üç kalbi var gerçekten');
  assert.equal(draft.title, 'Ahtapotun Tam Üç Kalbi Var Gerçekten');
  assert.deepEqual(autoFixDraft(GOOD_CARD, { limits: { maxSentences: 5 } }).fixes, []);
});

test('writeWithRules: title case başlık LLM turu harcamadan düzelir', async () => {
  const llm = fakeLlm({
    writer: { ...GOOD_CARD, title: 'Ahtapotun Tam Üç Kalbi Var Gerçekten' },
  });
  const r = await writeWithRules(llm, [], { limits: writingLimits(null), hook: 'h', support: 's' });
  assert.equal(r.outcome, 'ok');
  assert.deepEqual(r.autofix, ['title_case']);
  assert.equal(r.rewrites, 0);
  assert.equal(llm.calls.filter((c) => c.role === 'writer').length, 1);
});

test('writeWithRules: 64 karakterli başlık kabul edilir', async () => {
  const title = 'Ahtapotun üç kalbi ve mavi kanı bilim insanlarını hâlâ şaşırtıyor';
  assert.ok([...title].length >= 59 && [...title].length <= 70);
  const llm = fakeLlm({ writer: { ...GOOD_CARD, title } });
  const r = await writeWithRules(llm, [], { limits: writingLimits(null), hook: 'h', support: 's' });
  assert.equal(r.outcome, 'ok');
  assert.equal(llm.calls.length, 1);
});

test('autoFixDraft: kartın Türkçe metninde büyük geçen özel ad başlıkta korunur', () => {
  const draft = {
    title: 'Osmanlı Sultanı Yüzden Fazla Saat Kulesi Diktirdi',
    content: 'Osmanlı İmparatorluğu genelinde yüzden fazla saat kulesi inşa edildi.',
  };
  const { draft: out } = autoFixDraft(draft, { hook: 'clock towers', support: 'clock towers' });
  assert.equal(out.title, 'Osmanlı sultanı yüzden fazla saat kulesi diktirdi');
});
