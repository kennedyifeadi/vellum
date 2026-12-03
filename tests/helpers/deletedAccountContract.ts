import type { AuthOptions } from 'next-auth';
import { NextRequest } from 'next/server';
import { getAuthUserId } from '@/lib/auth/jwt';
import SupportTicket from '@/models/supportTicket';
import User from '@/models/user';
import { authOptionsFor } from '@/app/api/auth/[...nextauth]/route';
import { DELETE as deleteAccountRoute } from '@/app/api/user/delete/route';
// NextAuth's own handling of a Google callback, which signs in the linked account, creates
// one, or refuses. The package does not export it, so it is loaded by its path.
import callbackHandler from '../../node_modules/next-auth/core/lib/callback-handler';

// What deleting an account leaves behind, on any database. The test file that calls this
// mocks next/headers, @/lib/db/mongoose, @/lib/auth/jwt and @/lib/storage, and provides the
// database, with lib/db/mongodb.ts's client (NextAuth's adapter's) on the same one.

/** The sign-in links NextAuth's adapter keeps, as rows of its accounts collection. */
export type SignInLinks = () => Promise<Array<{ userId: string; providerAccountId: string }>>;

type HandlerOptions = Parameters<typeof callbackHandler>[0]['options'];
type JwtParams = Parameters<NonNullable<NonNullable<AuthOptions['callbacks']>['jwt']>>[0];

let people = 0;

function newGooglePerson() {
  people += 1;
  return { googleId: `google-${process.pid}-${people}`, email: `person${people}@deleted-account.test` };
}

/** Signs in as NextAuth does once Google has answered, and returns the token's account id. */
async function signInWithGoogle({ googleId, email }: ReturnType<typeof newGooglePerson>): Promise<string> {
  const options = authOptionsFor(new NextRequest('http://localhost:3000/api/auth/callback/google'));
  const account = { provider: 'google', type: 'oauth' as const, providerAccountId: googleId };
  const { user } = await callbackHandler({
    profile: { id: googleId, name: 'Ada Lovelace', email, image: null },
    account,
    options: {
      adapter: options.adapter,
      events: options.events,
      provider: options.providers.find(({ id }) => id === 'google'),
      session: { strategy: 'jwt' },
    } as unknown as HandlerOptions,
  });
  const token = await options.callbacks!.jwt!({ token: {}, user, account } as JwtParams);
  return token.id as string;
}

async function deleteAccountOf(userId: string) {
  jest.mocked(getAuthUserId).mockResolvedValue(userId);
  return deleteAccountRoute(new NextRequest('http://localhost:3000/api/user/delete', { method: 'DELETE' }));
}

let tickets = 0;

function submitTicket(owner: { userId: string } | { guestName: string; guestEmail: string }) {
  tickets += 1;
  const ticketId = `VEL-${process.pid}-${tickets}`;
  return SupportTicket.create({ ...owner, ticketId, subject: 'Help', category: 'general', message: 'Hello' });
}

export function describeDeletedAccount(database: string, signInLinks: SignInLinks) {
  describe(`deleting an account on ${database}`, () => {
    beforeEach(() => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    const linksOf = async (userId: string) => (await signInLinks()).filter((link) => link.userId === userId);

    it("deletes the account's support tickets and sign-in link, and not another account's or a guest's", async () => {
      const [mine, theirs] = [await signInWithGoogle(newGooglePerson()), await signInWithGoogle(newGooglePerson())];
      await submitTicket({ userId: mine });
      await submitTicket({ userId: mine });
      await submitTicket({ userId: theirs });
      await submitTicket({ guestName: 'Guest', guestEmail: 'guest@example.com' });
      const guestTickets = await SupportTicket.countDocuments({ guestEmail: 'guest@example.com' });

      expect((await deleteAccountOf(mine)).status).toBe(200);

      expect(await SupportTicket.countDocuments({ userId: mine })).toBe(0);
      expect(await linksOf(mine)).toEqual([]);
      expect(await SupportTicket.countDocuments({ userId: theirs })).toBe(1);
      expect(await linksOf(theirs)).toHaveLength(1);
      expect(await SupportTicket.countDocuments({ guestEmail: 'guest@example.com' })).toBe(guestTickets);
    });

    it('gives the same Google account a new, empty account at its next sign-in, and keeps signing it in', async () => {
      const person = newGooglePerson();
      const deleted = await signInWithGoogle(person);
      await submitTicket({ userId: deleted });
      expect((await deleteAccountOf(deleted)).status).toBe(200);

      const fresh = await signInWithGoogle(person);

      expect(fresh).not.toBe(deleted);
      expect(await User.findById(fresh).lean()).toMatchObject({ email: person.email, plan: 'Basic', isProfileComplete: false });
      expect(await SupportTicket.countDocuments({ userId: fresh })).toBe(0);
      expect(await signInWithGoogle(person)).toBe(fresh);
      expect(await signInWithGoogle(person)).toBe(fresh);
      expect(await linksOf(deleted)).toEqual([]);
      expect(await linksOf(fresh)).toEqual([expect.objectContaining({ providerAccountId: person.googleId })]);
    });
  });
}
