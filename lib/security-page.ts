import { MIN_LOCK_PASSWORD_LENGTH } from '@/lib/pdf/lock-password';
import { STORAGE_LIMITS } from '@/lib/storage-limits';
import { VIDEO_RESULT_TTL_HOURS } from '@/lib/video/video-result-ttl';

// The Security page's words, in one place. Each fact was checked against the code it describes;
// recheck it there before changing it.

export const SECURITY_TITLE = 'Security | Vellum';

export const SECURITY_DESCRIPTION =
  'What happens to the files you give Vellum: sent over HTTPS, processed on our own servers, and deleted on a schedule.';

export const SECURITY_HERO = {
  title: "Your file does its job. Then it's gone.",
  // The last sentence is the owner's stated policy, word for word.
  lede:
    "Here's exactly what happens to everything you give Vellum, from the moment you drop it in to the moment it's deleted. " +
    'We never read, sell, or use your files for anything but your conversion.',
};

/** The 3D clip that follows one file from upload to deletion, and its last frame. */
export const FILE_LIFE_CLIP = {
  src: '/security/file-life.mp4',
  poster: '/security/file-life.jpg',
  width: 1280,
  height: 720,
};

export interface FileLifeStep {
  label: string;
  /** When the clip reaches this step, in seconds of the clip at normal speed. */
  startsAt: number;
}

export const FILE_LIFE_STEPS: FileLifeStep[] = [
  { label: 'Sent over HTTPS', startsAt: 0.3 },
  { label: 'Converted on our servers', startsAt: 2.3 },
  { label: 'Downloaded by you', startsAt: 4.15 },
  { label: 'Deleted on schedule', startsAt: 5.3 },
];

/** A fact: its lead words, which stand out, and the rest of it. */
export interface SecurityFact {
  lead: string;
  rest: string;
}

export interface SecuritySection {
  id: string;
  title: string;
  /** A frame of the clip, the clip's size, in public/security. */
  still: string;
  facts: SecurityFact[];
}

const { Basic, Pro, Enterprise } = STORAGE_LIMITS;

export const SECURITY_SECTIONS: SecuritySection[] = [
  {
    id: 'deleted-on-time',
    title: 'Deleted on time',
    still: '/security/still-timer.jpg',
    facts: [
      {
        lead: 'No account.',
        rest: `Your files are converted and handed back, not stored. Compress Video holds your upload only while it works and keeps the result for ${VIDEO_RESULT_TTL_HOURS} hours.`,
      },
      {
        lead: 'Signed in.',
        rest:
          `Results, history and uploaded documents are deleted after your plan's period: Basic ${Basic.retentionDays} days, Pro ${Pro.retentionDays}, Enterprise ${Enterprise.retentionDays}. ` +
          `Compressed videos go after ${VIDEO_RESULT_TTL_HOURS} hours.`,
      },
      {
        lead: 'Auto-delete on.',
        rest: `Results aren't stored at all, except Compress Video's, which are kept for ${VIDEO_RESULT_TTL_HOURS} hours.`,
      },
    ],
  },
  {
    id: 'kept-to-itself',
    title: 'Kept to itself while it works',
    still: '/security/still-server.jpg',
    facts: [
      {
        lead: 'Our own servers.',
        rest: 'Files are processed there and never sent to another service. No analytics, no ad trackers.',
      },
      { lead: 'Web pages', rest: 'are captured by a browser that can reach only the public internet, never private networks.' },
      { lead: 'Word documents', rest: 'are converted with no network access and scripts turned off.' },
      { lead: 'Fair use.', rest: 'One conversion at a time per person, so no one can tie up the service.' },
    ],
  },
  {
    id: 'only-you',
    title: 'Only you get it back',
    still: '/security/still-https.jpg',
    facts: [
      { lead: 'In transit,', rest: 'everything travels over HTTPS, and browsers are told to use nothing else.' },
      { lead: 'At rest,', rest: 'stored files sit in Cloudflare R2, which encrypts them.' },
      {
        lead: 'Guest videos',
        rest: 'can only be fetched with a random key held by your browser. We keep only a fingerprint of that key.',
      },
      {
        lead: 'Lock PDF',
        rest: `encrypts with AES-256. Passwords are at least ${MIN_LOCK_PASSWORD_LENGTH} characters and are never stored or logged.`,
      },
    ],
  },
  {
    id: 'your-account',
    title: 'Your account, your call',
    still: '/security/still-dissolve.jpg',
    facts: [
      {
        lead: 'Sign in',
        rest: "with Google or a one-time email code. See every device you're signed in on, and sign any of them out.",
      },
      {
        lead: 'Delete your account',
        rest: 'and everything you stored goes with it: history, results, documents, videos and support messages.',
      },
    ],
  },
];

export const SECURITY_CLOSING = {
  title: 'Questions about your data?',
  lede: 'Ask us anything about how Vellum handles your files.',
  action: 'Contact us',
};
