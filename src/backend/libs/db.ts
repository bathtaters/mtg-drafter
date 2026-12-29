import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "generated/prisma/client";

// Fail fast with a readable message if DATABASE_URL is set but malformed
if (
  process.env.DATABASE_URL &&
  !/^postgres(ql)?:\/\//.test(process.env.DATABASE_URL)
) {
  throw new Error(
    `DATABASE_URL must start with postgres:// or postgresql:// (got: ${JSON.stringify(process.env.DATABASE_URL.slice(0, 16))}...)`,
  );
}

declare global {
  var db: PrismaClient | undefined;
}

let prisma: PrismaClient;

const newClient = () =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

if (process.env.NODE_ENV === "production") prisma = newClient();
// For hot loading in dev env (Prevent multiple instances)
else {
  if (!global.db) global.db = newClient();
  prisma = global.db;
}

export default prisma;

const prismaErrors = [
  Prisma.PrismaClientRustPanicError,
  Prisma.PrismaClientValidationError,
  Prisma.PrismaClientKnownRequestError,
  Prisma.PrismaClientUnknownRequestError,
  Prisma.PrismaClientInitializationError,
];

export type DatabaseError = (typeof prismaErrors)[number];

export const isDbErr = (err: any): err is DatabaseError =>
  prismaErrors.some((errorType) => err instanceof errorType);
