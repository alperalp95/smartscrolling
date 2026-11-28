import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../src/theme';
import { type BrandCard, brandMark } from '../../src/theme/brand';

type BrandMarkProps = {
  // Çizim alanının kenarı (dp). `cropped` iken yine bu ölçekle çizilir, kutu kırpılır.
  size: number;
  // true ise kutu işaretin sınırlarına kırpılır (yazı yanında kullanılır).
  cropped?: boolean;
  testID?: string;
};

const GRADIENT_START = { x: 0, y: 0 };
const GRADIENT_END = { x: 1, y: 1 };

// Bir kartın konum, boyut ve köşe ölçüsü (birim × ölçek). Açılış animasyonu da aynısını kullanır.
export function brandCardStyle(card: BrandCard, scale: number, offsetX = 0, offsetY = 0) {
  return {
    position: 'absolute' as const,
    left: (card.x - offsetX) * scale,
    top: (card.y - offsetY) * scale,
    width: card.w * scale,
    height: card.h * scale,
    borderRadius: card.r * scale,
    opacity: card.opacity,
  };
}

// Yukarı ok: iki yuvarlak çubuk. Çizim alanına göre mutlak konumlanır.
export function BrandChevron({
  scale,
  offsetX = 0,
  offsetY = 0,
  testID = 'brand-mark',
}: {
  scale: number;
  offsetX?: number;
  offsetY?: number;
  testID?: string;
}) {
  const { chevron } = brandMark;
  const stroke = chevron.strokeWidth * scale;
  return (
    <>
      {chevron.points.slice(1).map(([x2, y2], i) => {
        const [x1, y1] = chevron.points[i];
        const length = Math.hypot(x2 - x1, y2 - y1) * scale + stroke;
        const angle = Math.atan2(y2 - y1, x2 - x1);
        return (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: sabit, sıralı iki çubuk
            key={i}
            testID={`${testID}-bar-${i}`}
            style={[
              s.bar,
              {
                left: ((x1 + x2) / 2 - offsetX) * scale - length / 2,
                top: ((y1 + y2) / 2 - offsetY) * scale - stroke / 2,
                width: length,
                height: stroke,
                borderRadius: stroke / 2,
                transform: [{ rotate: `${angle}rad` }],
              },
            ]}
          />
        );
      })}
    </>
  );
}

// smartscroll işareti: üç basamaklı kart ve yukarı ok. Dekordur; ekran okuyucudan gizlidir.
export function BrandMark({ size, cropped = false, testID = 'brand-mark' }: BrandMarkProps) {
  const scale = size / brandMark.viewBox;
  const { bounds } = brandMark;
  const offsetX = cropped ? bounds.x : 0;
  const offsetY = cropped ? bounds.y : 0;
  const width = cropped ? bounds.w * scale : size;
  const height = cropped ? bounds.h * scale : size;

  return (
    <View testID={testID} accessible={false} style={{ width, height }}>
      {brandMark.cards.map((card, i) => (
        <LinearGradient
          // biome-ignore lint/suspicious/noArrayIndexKey: sabit, sıralı üç kart
          key={i}
          testID={`${testID}-card-${i}`}
          colors={brandMark.gradient}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={brandCardStyle(card, scale, offsetX, offsetY)}
        />
      ))}
      <BrandChevron scale={scale} offsetX={offsetX} offsetY={offsetY} testID={testID} />
    </View>
  );
}

const s = StyleSheet.create({
  bar: { position: 'absolute', backgroundColor: colors.text },
});
