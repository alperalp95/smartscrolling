import { fireEvent, render } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { InterestTile } from '../interest-tile';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: jest.fn(() => false),
}));

describe('InterestTile', () => {
  it('seçiliyken accessibilityState.selected true olur', () => {
    const { getByTestId } = render(
      <InterestTile label="Bilim" icon="flask-outline" selected onPress={jest.fn()} testID="t" />,
    );
    expect(getByTestId('t').props.accessibilityState).toEqual({ selected: true });
    expect(getByTestId('t').props.accessibilityRole).toBe('button');
  });

  it('seçili değilken selected false; basınca onPress çağrılır', () => {
    const onPress = jest.fn();
    const { getByTestId, getByText } = render(
      <InterestTile
        label="Tarih"
        icon="time-outline"
        selected={false}
        onPress={onPress}
        testID="t"
      />,
    );
    expect(getByTestId('t').props.accessibilityState).toEqual({ selected: false });
    expect(getByText('Tarih')).toBeTruthy();
    fireEvent.press(getByTestId('t'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('basınca önce seçim titreşimi, sonra onPress çalışır', () => {
    const onPress = jest.fn();
    (Haptics.selectionAsync as jest.Mock).mockClear();
    const { getByTestId } = render(
      <InterestTile
        label="Tarih"
        icon="time-outline"
        selected={false}
        onPress={onPress}
        testID="t"
      />,
    );
    fireEvent.press(getByTestId('t'));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
