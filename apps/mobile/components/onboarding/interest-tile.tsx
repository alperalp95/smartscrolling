import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { haptic, useEnterStyle, usePopStyle, usePressScale } from '../../src/lib/motion';
import { colors, radius, space, type } from '../../src/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

// Temada karşılığı olmayan ölçüler (dp).
const TILE_HEIGHT = 84;
const ICON_SIZE = 24;
const CHECK_SIZE = 20;
const BORDER_WIDTH = 1;

type InterestTileProps = {
  label: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
  testID?: string;
  enterIndex?: number;
};

export function InterestTile({
  label,
  icon,
  selected,
  onPress,
  testID,
  enterIndex,
}: InterestTileProps) {
  const tint = selected ? colors.text : colors.textSecondary;
  const enterStyle = useEnterStyle(enterIndex ?? 0);
  const press = usePressScale();
  const popStyle = usePopStyle(selected);
  return (
    <Reanimated.View style={[s.wrap, enterStyle]}>
      <Reanimated.View style={[s.wrap, press.style]}>
        <TouchableOpacity
          onPress={() => {
            haptic.select();
            onPress();
          }}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityState={{ selected }}
          testID={testID}
          style={[s.tile, selected && s.selected]}
        >
          <View style={s.top}>
            <Ionicons name={icon} size={ICON_SIZE} color={tint} />
            {selected ? (
              <Reanimated.View style={popStyle}>
                <Ionicons name="checkmark-circle" size={CHECK_SIZE} color={colors.text} />
              </Reanimated.View>
            ) : null}
          </View>
          <Text style={[s.label, { color: tint }]} numberOfLines={1}>
            {label}
          </Text>
        </TouchableOpacity>
      </Reanimated.View>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1 },
  tile: {
    flex: 1,
    height: TILE_HEIGHT,
    justifyContent: 'space-between',
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: BORDER_WIDTH,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.fill, borderColor: colors.text },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  label: { ...type.button },
});
