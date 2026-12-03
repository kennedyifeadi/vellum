import type { MemoryModel } from './helpers/memoryModel';
import { createMemoryMongoClient, type MemoryMongoClient } from './helpers/memoryMongoClient';
import { describeDeletedAccount } from './helpers/deletedAccountContract';

let mockAdapterDatabase: MemoryMongoClient;
let mockConnected: Promise<MemoryMongoClient['client']>;

jest.mock('@/lib/db/mongoose', () => ({ __esModule: true, default: jest.fn().mockResolvedValue(true) }));
jest.mock('@/lib/db/mongodb', () => ({ getMongoClient: () => mockConnected }));
jest.mock('@/lib/auth/jwt', () => ({ getAuthUserId: jest.fn() }));
jest.mock('next/headers', () => ({ cookies: async () => ({ delete: () => undefined }) }));
jest.mock('@/lib/storage', () => ({ getStorage: () => ({}), LocalDiskStorage: class {} }));
jest.mock('@/models/user', () => jest.requireActual('./helpers/memoryModel').memoryModelModule());
jest.mock('@/models/conversion', () => jest.requireActual('./helpers/memoryModel').memoryModelModule());
jest.mock('@/models/userDocument', () => jest.requireActual('./helpers/memoryModel').memoryModelModule());
jest.mock('@/models/supportTicket', () => jest.requireActual('./helpers/memoryModel').memoryModelModule());
jest.mock('@/lib/video/video-job-store', () => ({
  ...jest.requireActual('@/lib/video/video-job-store'),
  createMongoVideoJobStore: () => jest.requireActual('./helpers/memoryVideoJobStore').createMemoryVideoJobStore(),
}));

import User from '@/models/user';
import SupportTicket from '@/models/supportTicket';

const users = User as unknown as MemoryModel;
const tickets = SupportTicket as unknown as MemoryModel;

jest.setTimeout(30_000);

beforeEach(() => {
  users.reset();
  tickets.reset();
  // NextAuth's adapter writes its users collection, which is the one the User model reads.
  mockAdapterDatabase = createMemoryMongoClient({ users });
  mockConnected = Promise.resolve(mockAdapterDatabase.client);
});

describeDeletedAccount('an in-memory database', async () =>
  mockAdapterDatabase
    .rows('accounts')
    .all()
    .map((row) => ({ userId: String(row.userId), providerAccountId: row.providerAccountId })),
);
