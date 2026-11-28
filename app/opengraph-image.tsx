import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import VellumMark from '@/components/shared/VellumMark';
import { SITE_DESCRIPTION } from '@/lib/site';

export const alt = 'Vellum';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// The image cannot read CSS variables: these are --color-ink and --color-ink-muted in app/globals.css.
const INK = '#111827';
const INK_MUTED = '#6b7280';

const WORD_SIZE = 112;
const DESCRIPTION_SIZE = 36;

// Passing any font drops next/og's own, so its bundled Geist Regular is passed back for the description.
async function fonts() {
  const [semiBold, regular] = await Promise.all([
    readFile(join(process.cwd(), 'assets/fonts/Geist-SemiBold.ttf')),
    readFile(join(process.cwd(), 'node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf')),
  ]);
  return [
    { name: 'Geist', data: semiBold, weight: 600 as const, style: 'normal' as const },
    { name: 'Geist', data: regular, weight: 400 as const, style: 'normal' as const },
  ];
}

export default async function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#ffffff',
          fontFamily: 'Geist',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: WORD_SIZE * 0.32,
            color: INK,
            fontSize: WORD_SIZE,
            fontWeight: 600,
            letterSpacing: WORD_SIZE * -0.02,
          }}
        >
          <VellumMark size={WORD_SIZE * 1.05} />
          Vellum
        </div>
        <div style={{ marginTop: 40, color: INK_MUTED, fontSize: DESCRIPTION_SIZE, fontWeight: 400, lineHeight: 1.625 }}>
          {SITE_DESCRIPTION}
        </div>
      </div>
    ),
    { ...size, fonts: await fonts() },
  );
}
