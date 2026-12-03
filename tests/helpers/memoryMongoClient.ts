import { createMemoryModel, type MemoryModel, type Row } from './memoryModel';

// Stands in for the MongoClient of lib/db/mongodb.ts, with the collection operations NextAuth's
// adapter and the account deletion use. Each collection is a memory model, so the users
// collection can be the one the User model's mock reads too.
export function createMemoryMongoClient(shared: Record<string, MemoryModel> = {}) {
  const collections = new Map(Object.entries(shared));

  function rows(name: string): MemoryModel {
    if (!collections.has(name)) collections.set(name, createMemoryModel());
    return collections.get(name)!;
  }

  const collection = (name: string) => ({
    insertOne: async (row: Row) => ({ insertedId: rows(name).seed(row)._id }),
    findOne: async (filter: Row) => rows(name).findOne(filter),
    deleteOne: (filter: Row) => rows(name).deleteOne(filter),
    deleteMany: (filter: Row) => rows(name).deleteMany(filter),
  });

  const client = { db: () => ({ collection }) };
  return { client, rows };
}

export type MemoryMongoClient = ReturnType<typeof createMemoryMongoClient>;
