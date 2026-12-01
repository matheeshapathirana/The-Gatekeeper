// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HOW_TO_PLAY_STEPS, HowToPlay } from './HowToPlay';

afterEach(cleanup);
const btn = (name: RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;

it('is a labelled modal that opens on step 1', () => {
  render(<HowToPlay onClose={vi.fn()} />);
  const dialog = screen.getByRole('dialog', { name: /how to play/i });
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  expect(dialog.className).toContain('z-[55]');
  expect(screen.getByText('Step 1 of 5')).toBeTruthy();
  expect(screen.getByRole('heading', { name: HOW_TO_PLAY_STEPS[0].title })).toBeTruthy();
  expect(btn(/back/i).disabled).toBe(true);
  expect(document.activeElement).toBe(btn(/next/i));
});

it('steps forward to Got it and back again', () => {
  const onClose = vi.fn();
  render(<HowToPlay onClose={onClose} />);
  for (let i = 1; i < 5; i++) fireEvent.click(btn(/next/i));
  expect(screen.getByText('Step 5 of 5')).toBeTruthy();
  expect(screen.getByRole('heading', { name: HOW_TO_PLAY_STEPS[4].title })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /next/i })).toBeNull();
  fireEvent.click(btn(/back/i));
  expect(screen.getByText('Step 4 of 5')).toBeTruthy();
  for (let i = 0; i < 10; i++) fireEvent.click(btn(/back/i));
  expect(screen.getByText('Step 1 of 5')).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
});

it('closes from Skip, Got it and Esc', () => {
  const onClose = vi.fn();
  render(<HowToPlay onClose={onClose} />);
  fireEvent.click(btn(/skip/i));
  fireEvent.keyDown(window, { key: 'Escape' });
  for (let i = 1; i < 5; i++) fireEvent.click(btn(/next/i));
  fireEvent.click(btn(/got it/i));
  expect(onClose).toHaveBeenCalledTimes(3);
});

it('has five steps naming the controls', () => {
  expect(HOW_TO_PLAY_STEPS).toHaveLength(5);
  const all = HOW_TO_PLAY_STEPS.map((s) => s.body).join(' ');
  for (const word of ['Breach', 'Rulebook', 'Safe', 'Report']) expect(all).toContain(word);
});
