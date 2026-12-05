import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { TouchableOpacity } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { usePopStyle, usePressScale } from '../../src/lib/motion';
import { colors } from '../../src/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

type IconButtonProps = {
  name: IconName;
  onPress: () => void;
  size?: number;
  color?: string;
  active?: boolean;
  activeName?: IconName;
  popOnActive?: boolean;
  testID?: string;
  accessibilityLabel: string;
};

function filledName(name: IconName, activeName?: IconName): IconName {
  if (activeName) return activeName;
  if (name.endsWith('-outline')) return name.slice(0, -'-outline'.length) as IconName;
  return name;
}

export function IconButton({
  name,
  onPress,
  size = 24,
  color = colors.text,
  active,
  activeName,
  popOnActive = false,
  testID,
  accessibilityLabel,
}: IconButtonProps) {
  const press = usePressScale();
  const pop = usePopStyle(popOnActive && !!active);
  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      hitSlop={8}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <Reanimated.View style={press.style}>
        <Reanimated.View style={pop}>
          <Ionicons name={active ? filledName(name, activeName) : name} size={size} color={color} />
        </Reanimated.View>
      </Reanimated.View>
    </TouchableOpacity>
  );
}
