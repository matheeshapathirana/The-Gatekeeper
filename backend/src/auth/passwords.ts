import bcrypt from 'bcrypt';

const COST = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// Started at import so the first unknown-email login is not slower than the rest.
const dummyHash = hashPassword('password-nobody-has');

// Unknown emails still pay for one bcrypt compare, so response time does not reveal them.
export async function burnPasswordCheck(plain: string): Promise<void> {
  await verifyPassword(plain, await dummyHash);
}
