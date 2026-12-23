import { Prisma } from '@prisma/client';

// P2002 = the database refused a duplicate value (a unique column such as the email).
export function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}