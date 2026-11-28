// v2 yazar: kural ihlallerini LLM'e dönmeden kodla düzeltir (saf, ağ yok).
// Amaç: yazılmış kartı sadece biçim yüzünden atmamak (başlık "Her Kelime Büyük", fazla cümle).

import { countSentences, isTitleCase } from './write.js';

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Kelimenin gövdesi: baştaki/sondaki noktalama ve kesme işaretinden sonraki ek atılır. */
function wordStem(word) {
  const trimmed = word.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  return trimmed.split(/['’]/u)[0];
}

function inSources(stem, sources) {
  if (!stem) return false;
  const re = new RegExp(`(^|[^\\p{L}])${escapeRe(stem)}(?![\\p{L}])`, 'u');
  return sources.some((s) => re.test(String(s ?? '')));
}

/**
 * "Her Kelimesi Büyük" başlığı Türkçe cümle düzenine çevirir. Kısaltmalar (NASA) ve kaynak
 * metinde büyük harfle geçen özel adlar korunur. Title case değilse aynen döner.
 */
export function fixTitleCase(title, { sources = [] } = {}) {
  if (!isTitleCase(title)) return title;
  const parts = String(title).split(/(\s+)/);
  let first = true;
  return parts
    .map((part) => {
      if (!part || /^\s+$/.test(part)) return part;
      if (first) {
        first = false;
        return part;
      }
      const stem = wordStem(part);
      if (!stem || stem === stem.toLocaleUpperCase('tr-TR')) return part; // kısaltma / harf yok
      if (inSources(stem, sources)) return part; // özel ad
      const i = part.search(/\p{L}/u);
      const ch = [...part.slice(i)][0];
      return part.slice(0, i) + ch.toLocaleLowerCase('tr-TR') + part.slice(i + ch.length);
    })
    .join('');
}

/** Cümle sayısı maxSentences'tan fazlaysa ilk maxSentences cümleyi tutar. */
export function trimSentences(content, maxSentences) {
  const text = String(content ?? '');
  if (countSentences(text) <= maxSentences) return text;
  const words = [...text.matchAll(/\S+/g)];
  for (let i = 1; i < words.length; i += 1) {
    const end = words[i].index + words[i][0].length;
    if (countSentences(text.slice(0, end)) > maxSentences) {
      return text.slice(0, words[i - 1].index + words[i - 1][0].length);
    }
  }
  return text;
}

/**
 * @param {{ title?: string, content?: string }} draft
 * @param {{ hook?: string, support?: string, limits?: { maxSentences?: number } }} ctx
 * @returns {{ draft: object, fixes: string[] }}
 */
export function autoFixDraft(draft, { hook, support, limits } = {}) {
  const fixes = [];
  let out = { ...draft };
  if (typeof out.title === 'string') {
    // Kartın kendi Türkçe metni de kaynak: İngilizce kaynakta geçmeyen Türkçe özel adlar
    // ("Osmanlı", "Berberi") metinde büyük harfle geçiyorsa başlıkta küçültülmez.
    const title = fixTitleCase(out.title, { sources: [hook, support, out.content] });
    if (title !== out.title) {
      out = { ...out, title };
      fixes.push('title_case');
    }
  }
  const max = limits?.maxSentences;
  if (typeof out.content === 'string' && Number.isInteger(max) && max > 0) {
    const content = trimSentences(out.content, max);
    if (content !== out.content) {
      out = { ...out, content };
      fixes.push('trim_sentences');
    }
  }
  return { draft: out, fixes };
}
