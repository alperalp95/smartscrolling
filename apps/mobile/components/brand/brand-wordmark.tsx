import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, space } from '../../src/theme';
import { brandMark } from '../../src/theme/brand';
import { GradientText } from '../ui/gradient';
import { BrandMark } from './brand-mark';

type BrandWordmarkProps = {
  // Yazı boyu (dp).
  size: number;
  // Solda işaret gösterilsin mi (varsayılan evet).
  mark?: boolean;
  accessibilityRole?: 'header';
  testID?: string;
};

// İşaretin yüksekliğinin yazı boyuna oranı; harf aralığı yazı boyunun %3'ü kadar sıkıdır (eksi).
const MARK_HEIGHT_RATIO = 1.2;
const LETTER_SPACING_RATIO = -0.03;

// "smartscroll" yazısı: "smart" beyaz, "scroll" marka degradesi; isteğe bağlı kırpılmış işaret.
export function BrandWordmark({
  size,
  mark = true,
  accessibilityRole,
  testID = 'brand-wordmark',
}: BrandWordmarkProps) {
  const textStyle = {
    fontFamily: fonts.extrabold,
    fontSize: size,
    lineHeight: Math.round(size * MARK_HEIGHT_RATIO),
    letterSpacing: size * LETTER_SPACING_RATIO,
  };
  // Kırpılmış işaretin yüksekliği = yazı boyu × oran; çizim ölçeği ona göre bulunur.
  const markSize = (size * MARK_HEIGHT_RATIO * brandMark.viewBox) / brandMark.bounds.h;

  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel="smartscroll"
      accessibilityRole={accessibilityRole}
      style={s.row}
    >
      {mark ? <BrandMark size={markSize} cropped /> : null}
      <View style={s.text}>
        <Text style={[textStyle, s.smart]}>smart</Text>
        <GradientText style={textStyle}>scroll</GradientText>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  text: { flexDirection: 'row', alignItems: 'center' },
  smart: { color: colors.text },
});
