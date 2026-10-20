export type PublicUser = { id: number; email: string; displayName: string };

// The only shape of a user that ever leaves the server.
export function toPublicUser(user: { id: number; email: string; displayName: string }): PublicUser {
  return { id: user.id, email: user.email, displayName: user.displayName };
}
