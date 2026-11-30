import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { FACT_REPORT_TEXT, submitFactReport } from '../../src/lib/factReports';
import { FactReportSheet } from '../fact-report-sheet';

jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: View };
});
jest.mock('@expo/vector-icons', () => {
  const { Text } = require('react-native');
  const Icon = ({ name }: { name: string }) => <Text>{name}</Text>;
  return { Ionicons: Icon, MaterialCommunityIcons: Icon };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../src/lib/factReports', () => {
  const actual = jest.requireActual('../../src/lib/factReports');
  return { ...actual, submitFactReport: jest.fn() };
});

const mockSubmit = submitFactReport as jest.Mock;
const fact = { id: 'f1', title: 'Test card' } as never;
const otherFact = { id: 'f2', title: 'Other card' } as never;

function setup(onClose = jest.fn(), f: unknown = fact) {
  return render(<FactReportSheet fact={f as never} onClose={onClose} />);
}

async function sendWith(api: ReturnType<typeof setup>) {
  fireEvent.press(api.getByTestId('fact-report-reason-typo'));
  await act(async () => {
    fireEvent.press(api.getByTestId('fact-report-send'));
  });
}

describe('FactReportSheet', () => {
  beforeEach(() => mockSubmit.mockReset());

  it('keeps send disabled until a reason is chosen', () => {
    const api = setup();
    expect(api.getByTestId('fact-report-send').props.accessibilityState.disabled).toBe(true);
    fireEvent.press(api.getByTestId('fact-report-reason-typo'));
    expect(api.getByTestId('fact-report-send').props.accessibilityState.disabled).toBe(false);
  });

  it('updates the note counter while typing', () => {
    const api = setup();
    fireEvent.changeText(api.getByTestId('fact-report-note'), 'abc');
    expect(api.getByText('3 / 500')).toBeTruthy();
  });

  it('submits with the right arguments, shows thanks and closes on done', async () => {
    mockSubmit.mockResolvedValue({ reported: true });
    const onClose = jest.fn();
    const api = setup(onClose);
    fireEvent.changeText(api.getByTestId('fact-report-note'), 'hello');
    await sendWith(api);
    expect(mockSubmit).toHaveBeenCalledWith({ factId: 'f1', note: 'hello', reason: 'typo' });
    expect(api.getByTestId('fact-report-thanks')).toBeTruthy();
    expect(api.getByText(FACT_REPORT_TEXT.thanksBody)).toBeTruthy();
    fireEvent.press(api.getByText(FACT_REPORT_TEXT.done));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the already-reported text as thanks', async () => {
    mockSubmit.mockResolvedValue({ alreadyReported: true, message: 'x', reported: false });
    const api = setup();
    await sendWith(api);
    expect(api.getByTestId('fact-report-thanks')).toBeTruthy();
    expect(api.getByText(FACT_REPORT_TEXT.already)).toBeTruthy();
  });

  it('keeps the form and the note on failure and shows the error', async () => {
    mockSubmit.mockResolvedValue({ message: 'fail', reported: false });
    const api = setup();
    fireEvent.changeText(api.getByTestId('fact-report-note'), 'keep me');
    await sendWith(api);
    await waitFor(() => expect(api.getByTestId('fact-report-error')).toBeTruthy());
    expect(api.getByText(FACT_REPORT_TEXT.failed)).toBeTruthy();
    expect(api.getByTestId('fact-report-note').props.value).toBe('keep me');
  });

  it('renders nothing when fact is null', () => {
    const api = setup(jest.fn(), null);
    expect(api.queryByTestId('fact-report-sheet')).toBeNull();
  });

  it('resets state when the fact changes', () => {
    const api = setup();
    fireEvent.changeText(api.getByTestId('fact-report-note'), 'abc');
    api.rerender(<FactReportSheet fact={otherFact} onClose={jest.fn()} />);
    expect(api.getByTestId('fact-report-note').props.value).toBe('');
    expect(api.getByTestId('fact-report-send').props.accessibilityState.disabled).toBe(true);
  });
});
