import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { colors, quotePanel, radius, space, type } from '../../src/theme';
import { GradientText } from '../ui/gradient';

export type FactQuotePanelProps = {
  meta: string;
  title: string;
};

const glowStart = { x: 0, y: 0 };
const glowEnd = { x: 1, y: 1 };

// Resimsiz kartın görsel alanı: paylaşım görselindeki (C1) alıntı diliyle yazılı panel.
export function FactQuotePanel({ meta, title }: FactQuotePanelProps) {
  return (
    <View style={s.root} testID="feed-quote-panel">
      <LinearGradient
        colors={colors.brandGradient}
        start={glowStart}
        end={glowEnd}
        style={[s.glow, s.glowTop]}
        pointerEvents="none"
      />
      <LinearGradient
        colors={colors.brandGradient}
        start={glowStart}
        end={glowEnd}
        style={[s.glow, s.glowBottom]}
        pointerEvents="none"
      />
      <View
        style={s.quote}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <GradientText style={type.shareQuote}>{'“'}</GradientText>
      </View>
      <View style={s.content}>
        <GradientText style={type.meta}>{meta}</GradientText>
        <Text
          style={s.title}
          numberOfLines={4}
          testID="feed-quote-title"
          accessibilityRole="header"
        >
          {title}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface, overflow: 'hidden' },
  glow: {
    position: 'absolute',
    width: quotePanel.glowSize,
    height: quotePanel.glowSize,
    borderRadius: radius.full,
    opacity: quotePanel.glowOpacity,
  },
  glowTop: { top: -quotePanel.glowSize / 2, right: -quotePanel.glowSize / 2 },
  glowBottom: { bottom: -quotePanel.glowSize / 2, left: -quotePanel.glowSize / 2 },
  quote: { position: 'absolute', top: space.xxl, left: space.xxl },
  content: { flex: 1, justifyContent: 'flex-end', padding: space.xxl, gap: space.sm },
  title: { ...type.shareTitle, color: colors.text },
});
