import type { Metadata } from 'next';
import { Mona_Sans } from 'next/font/google';
import HomeStory from '@/components/marketing/home/HomeStory';
import HomeToolList from '@/components/marketing/home/HomeToolList';
import { HOME_DESCRIPTION, HOME_TITLE } from '@/lib/home-page';

// The width axis is what squeezes the word "Compress".
const monaSans = Mona_Sans({ subsets: ['latin'], weight: 'variable', axes: ['wdth'] });

export const metadata: Metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
};

export default function Home() {
  return (
    <div className={`${monaSans.className} text-ink [--home-edge:clamp(20px,3.4vw,56px)]`}>
      <HomeStory />
      <HomeToolList />
    </div>
  );
}
