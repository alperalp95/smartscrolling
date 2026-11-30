import { supabase } from './supabase';

// Kart bildirimi metinleri ve sebepleri. Kod bilmeden düzenlenebilir: yalnız tırnak içindeki yazıları değiştirin.
export type FactReportReason =
  | 'wrong_information'
  | 'typo'
  | 'irrelevant_image'
  | 'wrong_source'
  | 'other';

export const FACT_REPORT_REASONS: readonly { id: FactReportReason; label: string }[] = [
  { id: 'wrong_information', label: 'Yanlış bilgi' },
  { id: 'typo', label: 'Yazım / anlatım hatası' },
  { id: 'irrelevant_image', label: 'Görsel alakasız' },
  { id: 'wrong_source', label: 'Kaynak hatalı' },
  { id: 'other', label: 'Diğer' },
];

// Notun en fazla uzunluğu (harf sayısı). Veritabanındaki sınırla aynı olmalı.
export const FACT_REPORT_NOTE_MAX = 500;

export const FACT_REPORT_TEXT = {
  title: 'Hata bildir',
  question: 'Bu kartta ne yanlış?',
  noteLabel: 'Not',
  noteOptional: '(isteğe bağlı)',
  notePlaceholder: 'Doğrusu ne olmalı? Kısaca yaz.',
  send: 'Gönder',
  thanksTitle: 'Teşekkürler!',
  thanksBody: 'Bildirimini aldık. Kartı inceleyip gerekirse düzelteceğiz.',
  done: 'Tamam',
  already: 'Bu kartı zaten bildirdin.',
  failed: 'Gönderilemedi, tekrar dene.',
} as const;

export type SubmitFactReportInput = {
  factId: string;
  note?: string;
  reason: FactReportReason;
};

export type SubmitFactReportResult =
  | { reported: true }
  | { reported: false; alreadyReported?: true; message: string };

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export async function submitFactReport(
  input: SubmitFactReportInput,
): Promise<SubmitFactReportResult> {
  if (!isUuid(input.factId)) {
    return { message: FACT_REPORT_TEXT.failed, reported: false };
  }

  const trimmed = input.note?.trim() ?? '';
  const note = trimmed ? trimmed.slice(0, FACT_REPORT_NOTE_MAX) : null;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const { error } = await supabase.from('fact_reports').insert({
    fact_id: input.factId,
    note,
    reason: input.reason,
    user_id: session?.user?.id ?? null,
  });

  if (error) {
    if (error.code === '23505') {
      return { alreadyReported: true, message: FACT_REPORT_TEXT.already, reported: false };
    }
    console.error('[Dev] fact report submit failed:', error.message);
    return { message: FACT_REPORT_TEXT.failed, reported: false };
  }

  return { reported: true };
}
