import { FACT_REPORT_NOTE_MAX, FACT_REPORT_TEXT, submitFactReport } from '../factReports';

const mockInsert = jest.fn();
const mockGetSession = jest.fn();

jest.mock('../supabase', () => ({
  supabase: {
    auth: { getSession: () => mockGetSession() },
    from: (table: string) => ({
      insert: (row: unknown) => mockInsert(table, row),
    }),
  },
}));

const FACT_ID = '123e4567-e89b-12d3-a456-426614174000';

beforeEach(() => {
  mockInsert.mockReset().mockResolvedValue({ error: null });
  mockGetSession.mockReset().mockResolvedValue({ data: { session: { user: { id: 'user-1' } } } });
});

describe('submitFactReport', () => {
  it('inserts the report with the session user', async () => {
    const result = await submitFactReport({ factId: FACT_ID, note: 'Yanlis', reason: 'typo' });

    expect(result).toEqual({ reported: true });
    expect(mockInsert).toHaveBeenCalledWith('fact_reports', {
      fact_id: FACT_ID,
      note: 'Yanlis',
      reason: 'typo',
      user_id: 'user-1',
    });
  });

  it('sends user_id null for guests', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    await submitFactReport({ factId: FACT_ID, reason: 'other' });

    expect(mockInsert.mock.calls[0][1].user_id).toBeNull();
  });

  it('turns an empty note into null', async () => {
    await submitFactReport({ factId: FACT_ID, note: '   ', reason: 'other' });

    expect(mockInsert.mock.calls[0][1].note).toBeNull();
  });

  it('truncates a 600 character note to the maximum', async () => {
    await submitFactReport({ factId: FACT_ID, note: 'a'.repeat(600), reason: 'other' });

    expect(mockInsert.mock.calls[0][1].note).toHaveLength(FACT_REPORT_NOTE_MAX);
  });

  it('reports alreadyReported on unique violation 23505', async () => {
    mockInsert.mockResolvedValue({ error: { code: '23505', message: 'dup' } });

    expect(await submitFactReport({ factId: FACT_ID, reason: 'typo' })).toEqual({
      alreadyReported: true,
      message: FACT_REPORT_TEXT.already,
      reported: false,
    });
  });

  it('returns the failed message on other errors', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    mockInsert.mockResolvedValue({ error: { code: '500', message: 'boom' } });

    expect(await submitFactReport({ factId: FACT_ID, reason: 'typo' })).toEqual({
      message: FACT_REPORT_TEXT.failed,
      reported: false,
    });
    expect(mockInsert).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('does not insert when factId is not a uuid', async () => {
    const result = await submitFactReport({ factId: 'nope', reason: 'typo' });

    expect(result).toEqual({ message: FACT_REPORT_TEXT.failed, reported: false });
    expect(mockInsert).not.toHaveBeenCalled();
  });
});
