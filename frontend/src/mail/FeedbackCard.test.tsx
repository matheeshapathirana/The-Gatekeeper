// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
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
  it('shows heading, sentence and the result pills', () => {
    render(<FeedbackCard verdict="report" result={phishing} onNext={() => {}} />);
    expect(screen.getByRole('heading', { name: 'NICE CATCH!' })).toBeTruthy();
    expect(screen.getByText('That email was phishing, and you reported it.')).toBeTruthy();
    const pills = within(screen.getByRole('list', { name: 'Result' })).getAllByRole('listitem');
    expect(pills.map((pill) => pill.textContent)).toEqual(['+100 correct', 'Breach +0%']);
  });

  it('does not list the red flags', () => {
    render(<FeedbackCard verdict="report" result={phishing} onNext={() => {}} />);
    expect(screen.queryByText(/RED FLAGS/i)).toBeNull();
    expect(screen.queryByText('Sender is payflow-verify.net, not payflow.com')).toBeNull();
    expect(screen.queryByText('The button goes to a fake login page')).toBeNull();
  });

  it('titles the explanation by whether the email was phishing', () => {
    const { unmount } = render(<FeedbackCard verdict="report" result={phishing} onNext={() => {}} />);
    expect(screen.getByText("WHY IT'S PHISHING")).toBeTruthy();
    unmount();

    const genuine = makeResult({ correct: true, scoreDelta: 100, explanation: 'This came from a Ravenmoor domain.' });
    render(<FeedbackCard verdict="safe" result={genuine} onNext={() => {}} />);
    expect(screen.getByText("WHY IT'S GENUINE")).toBeTruthy();
    expect(screen.getByText('This came from a Ravenmoor domain.')).toBeTruthy();
  });

  it('leaves out the explanation box when the server sends none', () => {
    render(<FeedbackCard verdict="safe" result={makeResult({ correct: true })} onNext={() => {}} />);
    expect(screen.queryByText(/WHY IT/)).toBeNull();
  });

  it('shows the server explanation', () => {
    render(<FeedbackCard verdict="report" result={phishing} onNext={() => {}} />);
    expect(screen.getByText('Real PayFlow mail never comes from a lookalike domain.')).toBeTruthy();
  });

  it('a wrong answer gets the red header and the breach pill', () => {
    const wrong = makeResult({ correct: false, breachDelta: 25 });
    render(<FeedbackCard verdict="safe" result={wrong} onNext={() => {}} />);
    expect(screen.getByRole('heading', { name: 'YOU GOT PHISHED' })).toBeTruthy();
    expect(screen.getByText('Breach +25%')).toBeTruthy();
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
