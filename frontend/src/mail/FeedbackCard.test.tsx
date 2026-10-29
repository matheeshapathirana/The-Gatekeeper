import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeedbackCard } from './FeedbackCard';
import { makeResult } from './testFixtures';

afterEach(cleanup);

const phishing = makeResult({
  correct: true,
  scoreDelta: 100,
  redFlags: [
    { category: 'sender', text: 'Sender is payflow-verify.net, not payflow.com' },
    { category: 'links', text: 'The button goes to a fake login page' },
  ],
  explanation: 'Real PayFlow mail never comes from a lookalike domain.',
});

describe('FeedbackCard', () => {
  it('shows tag, heading and sentence', () => {
    render(<FeedbackCard verdict="report" result={phishing} onNext={() => {}} />);
    expect(screen.getByText('CORRECT · +100 POINTS')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'NICE CATCH!' })).toBeTruthy();
    expect(screen.getByText('That email was phishing, and you reported it.')).toBeTruthy();
  });

  it('numbers the red flags and shows each text', () => {
    render(<FeedbackCard verdict="report" result={phishing} onNext={() => {}} />);
    expect(screen.getByText('THE RED FLAGS')).toBeTruthy();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]!.textContent).toContain('1');
    expect(items[0]!.textContent).toContain('Sender is payflow-verify.net, not payflow.com');
    expect(items[1]!.textContent).toContain('2');
    expect(items[1]!.textContent).toContain('The button goes to a fake login page');
  });

  it('omits the red flags label and list when there are none, and still shows the explanation', () => {
    const genuine = makeResult({ correct: true, scoreDelta: 100, explanation: 'This came from a Ravenmoor domain.' });
    render(<FeedbackCard verdict="safe" result={genuine} onNext={() => {}} />);
    expect(screen.queryByText('THE RED FLAGS')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByText('This came from a Ravenmoor domain.')).toBeTruthy();
  });

  it('shows the server explanation', () => {
    render(<FeedbackCard verdict="report" result={phishing} onNext={() => {}} />);
    expect(screen.getByText('Real PayFlow mail never comes from a lookalike domain.')).toBeTruthy();
  });

  it('a wrong answer gets the red tag with an icon and words', () => {
    const wrong = makeResult({ correct: false, breachDelta: 25 });
    render(<FeedbackCard verdict="safe" result={wrong} onNext={() => {}} />);
    expect(screen.getByRole('heading', { name: 'YOU GOT PHISHED' })).toBeTruthy();
    expect(screen.getByText('NOT QUITE · +25% BREACH')).toBeTruthy();
  });

  it('NEXT EMAIL calls onNext', () => {
    const onNext = vi.fn();
    render(<FeedbackCard verdict="report" result={phishing} onNext={onNext} />);
    fireEvent.click(screen.getByRole('button', { name: 'NEXT EMAIL' }));
    expect(onNext).toHaveBeenCalledOnce();
  });

  it('focuses NEXT EMAIL on open and gives focus back on close', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();

    const { unmount } = render(<FeedbackCard verdict="report" result={phishing} onNext={() => {}} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'NEXT EMAIL' }));

    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('is a dialog named by its heading', () => {
    render(<FeedbackCard verdict="report" result={phishing} onNext={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: 'NICE CATCH!' });
    expect(within(dialog).getByRole('button', { name: 'NEXT EMAIL' })).toBeTruthy();
  });
});
