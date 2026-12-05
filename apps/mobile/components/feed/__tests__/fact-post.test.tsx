import { act, fireEvent, render } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import type { FactType } from '../../../src/types';
import { FactPost, type FactPostProps } from '../fact-post';

const mockShareFact = jest.fn();
jest.mock('../../../src/lib/useShareFact', () => ({
  useShareFact: () => ({
    shareFact: (...args: unknown[]) => mockShareFact(...args),
    isSharing: false,
    shareHost: null,
  }),
}));
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: jest.fn(() => false),
}));
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: View };
});
jest.mock('@react-native-masked-view/masked-view', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: View };
});
jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return { Image: View };
});
jest.mock('@expo/vector-icons', () => {
  const { Text } = require('react-native');
  const Icon = ({ name }: { name: string }) => <Text testID="icon">{name}</Text>;
  return { Ionicons: Icon, MaterialCommunityIcons: Icon };
});

function makeFact(overrides: Partial<FactType> = {}): FactType {
  return {
    id: 'f1',
    title: 'Başlık',
    content: 'Kısa içerik.',
    category: 'Bilim',
    tags: [],
    read_time_sq: 30,
    likes: 0,
    media_url: null,
    visual_key: null,
    source_label: 'Kaynak adı',
    source_url: 'https://example.com',
    ...overrides,
  } as unknown as FactType;
}

function renderPost(item: FactType, overrides: Partial<FactPostProps> = {}) {
  const props: FactPostProps = {
    item,
    isActive: false,
    height: 800,
    onFinish: jest.fn(),
    onReadQualified: jest.fn(),
    toggleLike: jest.fn(),
    toggleSave: jest.fn(),
    isLiked: false,
    isSaved: false,
    tabBarHeight: 60,
    bottomInset: 0,
    topInset: 0,
    onExpandedChange: jest.fn(),
    isReviewMode: false,
    reviewVerdict: null,
    onOpenReview: jest.fn(),
    onAsk: jest.fn(),
    onReport: jest.fn(),
    ...overrides,
  };
  return { props, ...render(<FactPost {...props} />) };
}

describe('FactPost', () => {
  it('shows the quote panel (not the media fallback) when there is no image', () => {
    const { getByTestId, queryByTestId, getAllByText } = renderPost(makeFact());
    expect(getByTestId('feed-quote-panel')).toBeTruthy();
    expect(queryByTestId('media-fallback')).toBeNull();
    expect(getAllByText('Başlık').length).toBe(1);
  });

  it('keeps the title in the text block and no panel when the card has an image', () => {
    const { queryByTestId, getAllByText } = renderPost(
      makeFact({ media_url: 'https://example.com/a.jpg' }),
    );
    expect(queryByTestId('feed-quote-panel')).toBeNull();
    expect(getAllByText('Başlık').length).toBe(1);
  });

  it('shows "devamı" only when the body really overflows, and expands on press', () => {
    const content = 'a'.repeat(600);
    const { getByText, queryByText, UNSAFE_getAllByProps, props } = renderPost(
      makeFact({ content }),
    );
    expect(queryByText('devamı')).toBeNull();
    const measure = UNSAFE_getAllByProps({ children: content }).find(
      (n) => typeof n.props.onTextLayout === 'function',
    );
    if (!measure) throw new Error('measure text not found');
    act(() => {
      measure.props.onTextLayout({ nativeEvent: { lines: new Array(9).fill({}) } });
    });
    const more = getByText('devamı');
    expect(more).toBeTruthy();
    fireEvent.press(more);
    expect(props.onExpandedChange).toHaveBeenCalledWith(true);
  });

  it('collapses when the shrunken image is tapped (no close button)', () => {
    const content = 'a'.repeat(600);
    const { getByText, queryByTestId, getByTestId, UNSAFE_getAllByProps, props } = renderPost(
      makeFact({ content }),
      { isActive: true },
    );
    const measure = UNSAFE_getAllByProps({ children: content }).find(
      (n) => typeof n.props.onTextLayout === 'function',
    );
    act(() => {
      measure?.props.onTextLayout({ nativeEvent: { lines: new Array(9).fill({}) } });
    });
    expect(queryByTestId('feed-collapse-area')).toBeNull();
    fireEvent.press(getByText('devamı'));
    // Kapat butonu yok; görsele dokunmak kapatır.
    expect(queryByTestId('feed-collapse-button')).toBeNull();
    fireEvent.press(getByTestId('feed-collapse-area'));
    expect(props.onExpandedChange).toHaveBeenLastCalledWith(false);
  });

  it('collapses when the empty area below the text is tapped', () => {
    const content = 'b'.repeat(600);
    const { getByText, getByTestId, UNSAFE_getAllByProps, props } = renderPost(
      makeFact({ content }),
      { isActive: true },
    );
    const measure = UNSAFE_getAllByProps({ children: content }).find(
      (n) => typeof n.props.onTextLayout === 'function',
    );
    act(() => {
      measure?.props.onTextLayout({ nativeEvent: { lines: new Array(9).fill({}) } });
    });
    fireEvent.press(getByText('devamı'));
    fireEvent.press(getByTestId('feed-collapse-filler', { includeHiddenElements: true }));
    expect(props.onExpandedChange).toHaveBeenLastCalledWith(false);
  });

  it('hides "devamı" when the text fits', () => {
    const { queryByText, UNSAFE_getAllByProps } = renderPost(makeFact({ content: 'kısa' }));
    const measure = UNSAFE_getAllByProps({ children: 'kısa' }).find(
      (n) => typeof n.props.onTextLayout === 'function',
    );
    act(() => {
      measure?.props.onTextLayout({ nativeEvent: { lines: [{}] } });
    });
    expect(queryByText('devamı')).toBeNull();
  });

  it('wires the report button to onReport with the card', () => {
    const item = makeFact();
    const { getByTestId, props } = renderPost(item);
    fireEvent.press(getByTestId('feed-report-button'));
    expect(props.onReport).toHaveBeenCalledWith(item);
  });

  it('wires ask and save buttons', () => {
    const item = makeFact();
    const { getByTestId, props } = renderPost(item);
    fireEvent.press(getByTestId('card-ask-button'));
    expect(props.onAsk).toHaveBeenCalledWith(item);
    fireEvent.press(getByTestId('feed-save-button'));
    expect(props.toggleSave).toHaveBeenCalledWith('f1');
  });

  it("Paylaş düğmesi shareFact'i doğru kartla bir kez çağırır", () => {
    mockShareFact.mockClear();
    const item = makeFact();
    const { getByTestId } = renderPost(item);
    fireEvent.press(getByTestId('feed-share-button'));
    expect(mockShareFact).toHaveBeenCalledTimes(1);
    expect(mockShareFact).toHaveBeenCalledWith(item);
  });

  it('like button fires a haptic tap and toggles like', () => {
    (Haptics.impactAsync as jest.Mock).mockClear();
    const { props, getByTestId } = renderPost(makeFact());
    fireEvent.press(getByTestId('feed-like-button'));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(props.toggleLike).toHaveBeenCalledWith('f1');
  });

  it('save button fires a haptic tap and toggles save', () => {
    (Haptics.impactAsync as jest.Mock).mockClear();
    const { props, getByTestId } = renderPost(makeFact());
    fireEvent.press(getByTestId('feed-save-button'));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(props.toggleSave).toHaveBeenCalledWith('f1');
  });
});
