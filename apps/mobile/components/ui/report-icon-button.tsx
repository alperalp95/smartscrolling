import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, fonts } from '../../src/theme';

type ReportIconButtonProps = {
  onPress: () => void;
  testID?: string;
};

// Simge kutusu IconButton'daki 24 ile aynıdır.
const ICON_SIZE = 24;
// Üçgenin üst-orta geniş kısmına oturan "!" için ölçüler: 11 punto, satır 12, üstten 3.
const BANG_SIZE = 11;
const BANG_LINE = 12;
const BANG_TOP = 3;

export function ReportIconButton({ onPress, testID }: ReportIconButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={8}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel="Hata bildir"
      testID={testID}
    >
      <View style={s.box}>
        <MaterialCommunityIcons
          name="triangle-down-outline"
          size={ICON_SIZE}
          color={colors.danger}
        />
        <Text style={s.bang} allowFontScaling={false} importantForAccessibility="no">
          !
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  box: { width: ICON_SIZE, height: ICON_SIZE, alignItems: 'center', justifyContent: 'center' },
  bang: {
    position: 'absolute',
    top: BANG_TOP,
    fontFamily: fonts.extrabold,
    fontSize: BANG_SIZE,
    lineHeight: BANG_LINE,
    color: colors.danger,
  },
});
