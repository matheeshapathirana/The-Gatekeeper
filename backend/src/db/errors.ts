function prismaErrorCode(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
}

// Prisma reports a violated unique index as P2002.
export const isUniqueViolation = (error: unknown) => prismaErrorCode(error) === 'P2002';
// ...and an update that matched no row as P2025.
export const isRecordNotFound = (error: unknown) => prismaErrorCode(error) === 'P2025';
