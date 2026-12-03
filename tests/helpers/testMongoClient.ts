import { MongoClient, type MongoClientOptions } from 'mongodb';

// NextAuth's adapter and the account deletion reach MongoDB through getMongoClient, on the
// database MONGODB_URI names. A test on a real MongoDB hands them this client instead, on the
// database of its own that it gave mongoose.
export function createTestMongoClient(uri: string, dbName: string) {
  let connecting: Promise<MongoClient> | undefined;
  // The driver takes dbName as an option, like the path of a URI, though its types leave it out.
  const options = { dbName } as MongoClientOptions;
  return {
    get: () => (connecting ??= new MongoClient(uri, options).connect()),
    async close() {
      if (connecting) await (await connecting).close();
    },
  };
}
