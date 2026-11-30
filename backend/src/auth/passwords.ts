import bcrypt from 'bcrypt';

const COST = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

const dummyHash = hashPassword('password-nobody-has');

export async function burnPasswordCheck(plain: string): Promise<void> {
  await verifyPassword(plain, await dummyHash);
}
