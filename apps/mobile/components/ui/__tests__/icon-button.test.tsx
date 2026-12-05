import { fireEvent, render } from '@testing-library/react-native';
import { IconButton } from '../icon-button';

jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: jest.fn(() => false),
}));
jest.mock('@expo/vector-icons', () => {
  const { Text } = require('react-native');
  const Icon = ({ name }: { name: string }) => <Text testID="icon">{name}</Text>;
  return { Ionicons: Icon };
});

describe('IconButton', () => {
  it('calls onPress and exposes selected state', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <IconButton name="heart-outline" onPress={onPress} accessibilityLabel="Beğen" testID="b" />,
    );
    const btn = getByTestId('b');
    expect(btn.props.accessibilityState).toEqual({ selected: false });
    fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders with popOnActive and survives active change', () => {
    const { getByTestId, rerender } = render(
      <IconButton
        name="heart-outline"
        popOnActive
        onPress={jest.fn()}
        accessibilityLabel="Beğen"
        testID="b"
      />,
    );
    rerender(
      <IconButton
        name="heart-outline"
        popOnActive
        active
        onPress={jest.fn()}
        accessibilityLabel="Beğen"
        testID="b"
      />,
    );
    expect(getByTestId('b').props.accessibilityState).toEqual({ selected: true });
  });

  it('survives press in and out', () => {
    const { getByTestId } = render(
      <IconButton
        name="paper-plane-outline"
        onPress={jest.fn()}
        accessibilityLabel="Paylaş"
        testID="b"
      />,
    );
    fireEvent(getByTestId('b'), 'pressIn');
    fireEvent(getByTestId('b'), 'pressOut');
  });
});
