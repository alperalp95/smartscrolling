import { supabase } from '../supabase';
import { fetchUserPreferences, updateUserInterests } from '../userPreferences';

jest.mock('../supabase', () => ({ supabase: { from: jest.fn() } }));

const from = supabase.from as jest.Mock;

describe('userPreferences ilgi alanları', () => {
  it('updateUserInterests 5 anahtarı kesmeden yazar', async () => {
    const keys = ['bilim', 'tarih', 'felsefe', 'saglik', 'spor'];
    const upsert = jest.fn().mockReturnValue({
      select: () => ({ single: () => Promise.resolve({ data: { interests: keys }, error: null }) }),
    });
    from.mockReturnValue({ upsert });

    const result = await updateUserInterests('u1', keys as never);

    expect(upsert).toHaveBeenCalledWith({ id: 'u1', interests: keys }, { onConflict: 'id' });
    expect(result).toEqual(keys);
  });

  it("okunan ['Saglik'] değeri ['saglik'] olur", async () => {
    from.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: { interests: ['Saglik'] }, error: null }),
        }),
      }),
    });

    const prefs = await fetchUserPreferences('u1');

    expect(prefs.interests).toEqual(['saglik']);
  });
});
