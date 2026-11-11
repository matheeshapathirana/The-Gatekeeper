// The made-up values a page shows in its fields. The fields are read-only, so the player never types
// real details into the game; the odd ones (card number, date of birth) are the clue on a fake page.

const KNOWN: Record<string, { label: string; value: string | null }> = {
  email: { label: 'Email', value: null }, // the player's own login email
  password: { label: 'Password', value: '••••••••••••' },
  card_number: { label: 'Card number', value: '•••• •••• •••• 4821' },
  date_of_birth: { label: 'Date of birth', value: '14 / 03 / 1996' },
  phone: { label: 'Phone', value: '+44 7700 900123' },
};

export function fieldValue(field: string, playerEmail: string): { label: string; value: string } {
  const known = KNOWN[field];
  if (known) return { label: known.label, value: known.value ?? playerEmail };
  // A field this client does not know yet still renders, with a readable name.
  const words = field.replace(/_/g, ' ');
  return { label: words.charAt(0).toUpperCase() + words.slice(1), value: '••••••' };
}
