import mongoose from 'mongoose';
import { describeDeletedAccount } from './helpers/deletedAccountContract';
import { createTestMongoClient } from './helpers/testMongoClient';

// Runs only against a real MongoDB, which CI does not have: set VELLUM_TEST_MONGODB_URI to
// a server (e.g. mongodb://127.0.0.1:27017). Each run uses a database of its own and drops
// it afterwards.
const uri = process.env.VELLUM_TEST_MONGODB_URI;
const dbName = `vellum_deleted_account_test_${process.pid}_${Date.now()}`;
const mockAdapterClient = createTestMongoClient(uri ?? '', dbName);

jest.mock('@/lib/db/mongoose', () => ({ __esModule: true, default: jest.fn().mockResolvedValue(true) }));
jest.mock('@/lib/db/mongodb', () => ({ getMongoClient: () => mockAdapterClient.get() }));
jest.mock('@/lib/auth/jwt', () => ({ getAuthUserId: jest.fn() }));
jest.mock('next/headers', () => ({ cookies: async () => ({ delete: () => undefined }) }));
jest.mock('@/lib/storage', () => ({ getStorage: () => ({}), LocalDiskStorage: class {} }));

if (!uri) {
  describe('deleting an account on a real MongoDB', () => {
    it.skip('is skipped: set VELLUM_TEST_MONGODB_URI to run it', () => {});
  });
} else {
  jest.setTimeout(120_000);

  beforeAll(async () => {
    await mongoose.connect(uri, { dbName });
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await mockAdapterClient.close();
  });

  describeDeletedAccount('a real MongoDB', async () => {
    const links = await (await mockAdapterClient.get()).db().collection('accounts').find().toArray();
    return links.map((link) => ({ userId: link.userId.toHexString(), providerAccountId: link.providerAccountId }));
  });
}
