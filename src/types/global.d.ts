import type { PrismaClient } from "@prisma-gen/client";

// -- TYPESCRIPT HELPERS -- \\

export type Merge<A, B> = Omit<A, keyof B> & Pick<B, keyof A & keyof B>;

// -- TYPESCRIPT FIX -- \\

export declare global {
  // Fix Object return types
  export interface ObjectConstructor {
    keys<T>(
      o: T
    ): T extends object
      ? (keyof T)[]
      : T extends number
        ? []
        : T extends Array<any> | string
          ? string[]
          : never;

    fromEntries<K extends string | number | symbol, V>(
      entries: Array<[K, V]>
    ): Record<K, V>;
  }
}

// -- PRISMA HELPERS -- \\

export type DbTables = keyof Omit<PrismaClient, `$${string}` | symbol>;
