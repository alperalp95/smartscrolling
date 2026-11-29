import type { FactType } from '../../types';
import { failedRemoteImageUrls, resolveFactMedia } from '../factMedia';

const base = {
  id: 'f1',
  title: 'Başlık',
  content: 'İçerik',
  category: 'Bilim',
  media_url: null,
  visual_key: null,
} as unknown as FactType;

describe('resolveFactMedia', () => {
  afterEach(() => failedRemoteImageUrls.clear());

  it('kartın kendi uzak görselini döner', () => {
    const media = resolveFactMedia({ ...base, media_url: 'https://example.com/a.jpg' });
    expect(media).toEqual({ uri: 'https://example.com/a.jpg', localSource: null });
  });

  it('görsel yoksa ön ayarın stok görselini kullanmaz', () => {
    const media = resolveFactMedia({ ...base, visual_key: 'science-cosmos' });
    expect(media).toEqual({ uri: null, localSource: null });
  });

  it('uzak görsel hata verdiyse stok görsele düşmez', () => {
    failedRemoteImageUrls.add('https://example.com/b.jpg');
    const media = resolveFactMedia({
      ...base,
      media_url: 'https://example.com/b.jpg',
      visual_key: 'history-archive',
    });
    expect(media).toEqual({ uri: null, localSource: null });
  });
});
