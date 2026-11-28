import { brandMark } from '../brand';
import { colors } from '../colors';

describe('brand mark geometry', () => {
  it('uses the same gradient as colors.brandGradient', () => {
    expect([...brandMark.gradient]).toEqual([...colors.brandGradient]);
  });

  it('has 3 cards and the front card is fully opaque', () => {
    expect(brandMark.cards).toHaveLength(3);
    expect(brandMark.cards[2].opacity).toBe(1);
    expect(brandMark.cards[0].opacity).toBeLessThan(brandMark.cards[1].opacity);
  });
});
