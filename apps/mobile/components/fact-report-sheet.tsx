import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  FACT_REPORT_NOTE_MAX,
  FACT_REPORT_REASONS,
  FACT_REPORT_TEXT,
  type FactReportReason,
  submitFactReport,
} from '../src/lib/factReports';
import { colors, radius, space, type } from '../src/theme';
import type { FactType } from '../src/types';
import { BottomSheet } from './ui/bottom-sheet';
import { Chip } from './ui/chip';
import { GradientButton } from './ui/gradient';
import { IconButton } from './ui/icon-button';

// Teşekkür ekranındaki yeşil dairenin çapı ve içindeki onay işaretinin boyutu.
const THANKS_CIRCLE_SIZE = 64;
const THANKS_ICON_SIZE = 36;
// Not kutusunun en az yüksekliği (yaklaşık dört satır).
const NOTE_MIN_HEIGHT = 96;

type Status = 'form' | 'sending' | 'thanks' | 'already';

type FactReportSheetProps = {
  fact: FactType | null;
  onClose: () => void;
};

export function FactReportSheet({ fact, onClose }: FactReportSheetProps) {
  const [reason, setReason] = useState<FactReportReason | null>(null);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<Status>('form');
  const [failed, setFailed] = useState(false);

  const factId = fact?.id ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: kart değişince form sıfırlanmalı
  useEffect(() => {
    setReason(null);
    setNote('');
    setStatus('form');
    setFailed(false);
  }, [factId]);

  const sending = status === 'sending';
  const canSend = reason !== null && !sending;

  const handleSend = async () => {
    if (!fact || reason === null || sending) return;
    setFailed(false);
    setStatus('sending');
    const result = await submitFactReport({ factId: fact.id, note, reason });
    if (result.reported) {
      setStatus('thanks');
    } else if (result.alreadyReported) {
      setStatus('already');
    } else {
      setFailed(true);
      setStatus('form');
    }
  };

  const isThanks = status === 'thanks' || status === 'already';

  return (
    <BottomSheet
      visible={Boolean(fact)}
      onClose={onClose}
      title={FACT_REPORT_TEXT.title}
      subtitle={fact?.title ?? ''}
      testID="fact-report-sheet"
      headerRight={
        <IconButton
          name="close"
          onPress={onClose}
          accessibilityLabel="Kapat"
          testID="fact-report-close"
        />
      }
    >
      {isThanks ? (
        <View style={s.thanks} testID="fact-report-thanks">
          <View style={s.thanksCircle}>
            <Ionicons name="checkmark" size={THANKS_ICON_SIZE} color={colors.success} />
          </View>
          <Text style={s.thanksTitle}>{FACT_REPORT_TEXT.thanksTitle}</Text>
          <Text style={s.thanksBody}>
            {status === 'already' ? FACT_REPORT_TEXT.already : FACT_REPORT_TEXT.thanksBody}
          </Text>
          <GradientButton
            label={FACT_REPORT_TEXT.done}
            onPress={onClose}
            testID="fact-report-done"
          />
        </View>
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Text style={s.question}>{FACT_REPORT_TEXT.question}</Text>
          <View style={s.reasons}>
            {FACT_REPORT_REASONS.map((item) => (
              <Chip
                key={item.id}
                label={item.label}
                selected={reason === item.id}
                onPress={() => setReason(item.id)}
                testID={`fact-report-reason-${item.id}`}
              />
            ))}
          </View>

          <Text style={s.noteLabel}>
            {FACT_REPORT_TEXT.noteLabel}{' '}
            <Text style={s.noteOptional}>{FACT_REPORT_TEXT.noteOptional}</Text>
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            maxLength={FACT_REPORT_NOTE_MAX}
            multiline
            placeholder={FACT_REPORT_TEXT.notePlaceholder}
            placeholderTextColor={colors.textTertiary}
            style={s.input}
            textAlignVertical="top"
            testID="fact-report-note"
          />
          <Text style={s.counter}>
            {note.length} / {FACT_REPORT_NOTE_MAX}
          </Text>

          {failed ? (
            <Text style={s.error} testID="fact-report-error">
              {FACT_REPORT_TEXT.failed}
            </Text>
          ) : null}
          <GradientButton
            label={FACT_REPORT_TEXT.send}
            onPress={() => void handleSend()}
            disabled={!canSend}
            testID="fact-report-send"
          />
        </KeyboardAvoidingView>
      )}
    </BottomSheet>
  );
}

const s = StyleSheet.create({
  question: { ...type.button, color: colors.text, marginTop: space.lg },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  noteLabel: { ...type.button, color: colors.text, marginTop: space.xl },
  noteOptional: { ...type.body, color: colors.textTertiary },
  input: {
    ...type.body,
    backgroundColor: colors.fill,
    borderRadius: radius.md,
    color: colors.text,
    marginTop: space.sm,
    minHeight: NOTE_MIN_HEIGHT,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  counter: {
    ...type.caption,
    color: colors.textTertiary,
    marginBottom: space.lg,
    marginTop: space.xs,
    textAlign: 'right',
  },
  error: { ...type.caption, color: colors.danger, marginBottom: space.sm },
  thanks: { alignItems: 'center', gap: space.md, paddingTop: space.xl },
  thanksCircle: {
    alignItems: 'center',
    backgroundColor: colors.successSoft,
    borderRadius: radius.full,
    height: THANKS_CIRCLE_SIZE,
    justifyContent: 'center',
    width: THANKS_CIRCLE_SIZE,
  },
  thanksTitle: { ...type.screenTitle, color: colors.text },
  thanksBody: {
    ...type.body,
    color: colors.textSecondary,
    marginBottom: space.md,
    textAlign: 'center',
  },
});
