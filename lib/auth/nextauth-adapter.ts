import { defaultCollections, type MongoDBAdapterOptions } from '@next-auth/mongodb-adapter';
import { ObjectId } from 'mongodb';
import { getMongoClient } from '@/lib/db/mongodb';

/** How app/api/auth/[...nextauth]/route.ts sets up NextAuth's MongoDBAdapter. */
export const ADAPTER_OPTIONS: MongoDBAdapterOptions = {};

/**
 * Deletes the rows NextAuth's adapter keeps for an account: its sign-in sessions, then its
 * links to Google, so a failure in between leaves the account able to sign in. The account's
 * own row is in the users collection, which the User model reads.
 */
export async function deleteSignInRowsOf(userId: string): Promise<void> {
  const collections = { ...defaultCollections, ...ADAPTER_OPTIONS.collections };
  const db = (await getMongoClient()).db(ADAPTER_OPTIONS.databaseName);
  // The adapter stores userId as an ObjectId, which a string would not match.
  const owner = { userId: new ObjectId(userId) };
  await db.collection(collections.Sessions).deleteMany(owner);
  await db.collection(collections.Accounts).deleteMany(owner);
}
