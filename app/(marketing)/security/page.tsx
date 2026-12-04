import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import FileLifeClip from '@/components/marketing/FileLifeClip';
import { PRIMARY_PILL } from '@/components/marketing/marketingStyles';
import {
  FILE_LIFE_CLIP,
  SECURITY_CLOSING,
  SECURITY_DESCRIPTION,
  SECURITY_HERO,
  SECURITY_SECTIONS,
  SECURITY_TITLE,
  type SecuritySection,
} from '@/lib/security-page';

export const metadata: Metadata = {
  title: SECURITY_TITLE,
  description: SECURITY_DESCRIPTION,
};

type StillSide = 'left' | 'right';

export default function SecurityPage() {
  return (
    <div className="pb-16">
      <section className="marketing-hero mx-auto max-w-[1040px] px-6 pt-16 pb-12 text-center sm:pt-24">
        <h1 className="mx-auto max-w-[960px] text-[44px] leading-[1.05] font-bold tracking-[-0.035em] text-ink sm:text-[64px] lg:text-[80px]">
          {SECURITY_HERO.title}
        </h1>
        <p className="mx-auto mt-6 max-w-[680px] text-lg leading-relaxed text-ink-secondary sm:text-xl">{SECURITY_HERO.lede}</p>
      </section>

      <div className="mx-auto max-w-[1200px] px-6">
        <FileLifeClip />
        <div className="pt-8 min-[900px]:pt-16">
          {SECURITY_SECTIONS.map((section, i) => (
            <SecurityRow key={section.id} section={section} stillSide={i % 2 === 0 ? 'left' : 'right'} />
          ))}
        </div>
      </div>

      <section aria-labelledby="security-closing-title" className="mx-auto max-w-[880px] px-6 py-24 text-center min-[900px]:py-32">
        <h2 id="security-closing-title" className="text-[40px] leading-[1.05] font-bold tracking-[-0.03em] text-ink min-[900px]:text-[56px]">
          {SECURITY_CLOSING.title}
        </h2>
        <p className="mt-5 text-lg text-ink-secondary">{SECURITY_CLOSING.lede}</p>
        <Link href="/contact" className={`${PRIMARY_PILL} mt-8`}>
          {SECURITY_CLOSING.action}
        </Link>
      </section>
    </div>
  );
}

function SecurityRow({ section, stillSide }: { section: SecuritySection; stillSide: StillSide }) {
  const titleId = `${section.id}-title`;
  return (
    <section
      id={section.id}
      aria-labelledby={titleId}
      className="grid scroll-mt-24 items-center gap-8 py-12 min-[900px]:grid-cols-12 min-[900px]:gap-14 min-[900px]:py-16"
    >
      <div
        data-media-side={stillSide}
        className={`marketing-row-media min-[900px]:col-span-7 ${stillSide === 'right' ? 'min-[900px]:order-last' : ''}`}
      >
        <Image
          src={section.still}
          alt=""
          width={FILE_LIFE_CLIP.width}
          height={FILE_LIFE_CLIP.height}
          sizes="(min-width: 1200px) 672px, (min-width: 900px) 56vw, calc(100vw - 48px)"
          className="block h-auto w-full rounded-[28px]"
        />
      </div>
      <div className="marketing-row-text min-[900px]:col-span-5">
        <h2 id={titleId} className="text-[32px] leading-[1.1] font-bold tracking-[-0.03em] text-ink min-[900px]:text-[44px]">
          {section.title}
        </h2>
        <ul className="mt-6">
          {section.facts.map((fact) => (
            <li key={fact.lead} className="border-t border-border py-4 text-base leading-relaxed text-ink-secondary">
              <strong className="font-semibold text-ink">{fact.lead}</strong> {fact.rest}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
