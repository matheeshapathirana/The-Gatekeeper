// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { fieldValue } from './fieldValues';

const EMAIL = 'matheesha@ravenmoor.com';

describe('fieldValue', () => {
  it.each([
    ['email', { label: 'Email', value: EMAIL }],
    ['password', { label: 'Password', value: '••••••••••••' }],
    ['card_number', { label: 'Card number', value: '•••• •••• •••• 4821' }],
    ['date_of_birth', { label: 'Date of birth', value: '14 / 03 / 2006' }],
    ['phone', { label: 'Phone', value: '+94 7700 900123' }],
  ])('%s', (field, expected) => {
    expect(fieldValue(field, EMAIL)).toEqual(expected);
  });

  it('an unknown field gets a readable label and a hidden value', () => {
    expect(fieldValue('mothers_maiden_name', EMAIL)).toEqual({ label: 'Mothers maiden name', value: '••••••' });
  });
});
