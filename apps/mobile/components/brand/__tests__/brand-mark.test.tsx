import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { brandMark } from '../../../src/theme/brand';
import { BrandMark } from '../brand-mark';

jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: View };
});

describe('BrandMark', () => {
  it('draws 3 cards and 2 chevron bars', () => {
    const { getByTestId, queryByTestId } = render(<BrandMark size={100} />);
    for (const i of [0, 1, 2]) expect(getByTestId(`brand-mark-card-${i}`)).toBeTruthy();
    for (const i of [0, 1]) expect(getByTestId(`brand-mark-bar-${i}`)).toBeTruthy();
    expect(queryByTestId('brand-mark-card-3')).toBeNull();
  });

  it('places the front card from the mark geometry at size 100', () => {
    const { getByTestId } = render(<BrandMark size={100} />);
    const front = StyleSheet.flatten(getByTestId('brand-mark-card-2').props.style);
    expect(front.left).toBe(17);
    expect(front.top).toBe(26);
    expect(front.width).toBe(52);
    expect(front.height).toBe(66);
    expect(front.opacity).toBe(1);
  });

  it('scales every measure with size', () => {
    const { getByTestId } = render(<BrandMark size={50} testID="m" />);
    expect(StyleSheet.flatten(getByTestId('m').props.style)).toMatchObject({
      width: 50,
      height: 50,
    });
    expect(StyleSheet.flatten(getByTestId('m-card-2').props.style).width).toBe(26);
  });

  it('crops the box to the mark bounds when cropped', () => {
    const { getByTestId } = render(<BrandMark size={100} cropped />);
    const box = StyleSheet.flatten(getByTestId('brand-mark').props.style);
    expect(box.width).toBe(brandMark.bounds.w);
    expect(box.height).toBe(brandMark.bounds.h);
    const front = StyleSheet.flatten(getByTestId('brand-mark-card-2').props.style);
    expect(front.left).toBe(17 - brandMark.bounds.x);
    expect(front.top).toBe(26 - brandMark.bounds.y);
  });

  it('is decorative for accessibility', () => {
    const { getByTestId } = render(<BrandMark size={40} />);
    expect(getByTestId('brand-mark').props.accessible).toBe(false);
  });
});
