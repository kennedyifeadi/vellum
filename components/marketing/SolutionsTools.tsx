"use client";

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import SideDrawer from '@/components/dashboard/SideDrawer';
import SolutionsHero from '@/components/marketing/SolutionsHero';
import SolutionsToolRows from '@/components/marketing/SolutionsToolRows';
import { PRIMARY_PILL } from '@/components/marketing/solutionsStyles';
import { ALL_TOOLS } from '@/lib/tools';
import { SOLUTIONS_CLOSING, SOLUTIONS_PATH, SOLUTIONS_TITLE, toolPageTitle, toolPath } from '@/lib/solutions-pages';

function toolAt(pathname: string): string | null {
  const id = pathname.startsWith(`${SOLUTIONS_PATH}/`) ? pathname.slice(SOLUTIONS_PATH.length + 1) : null;
  return ALL_TOOLS.some((tool) => tool.id === id) ? id : null;
}

/**
 * The Solutions page and its tool sheet. Each open tool has its own address: opening and closing
 * one changes it without a reload, and Back closes the sheet, except while a file is processing.
 */
export default function SolutionsTools({ initialTool }: { initialTool: string | null }) {
  const [openTool, setOpenTool] = useState(initialTool);
  // Kept after the sheet closes, so it keeps its content while it slides away.
  const [shownTool, setShownTool] = useState(initialTool);
  const openToolRef = useRef(initialTool);
  const busyRef = useRef(false);
  // Set when this page pushed the open tool's history entry, so closing goes back over it.
  const pushedEntryRef = useRef(false);
  const closingRef = useRef(false);
  // The file the hero handed to the open sheet. Its own key gives each handoff a fresh sheet.
  const [sheetFile, setSheetFile] = useState<{ file: File; key: number } | null>(null);

  // A shallow address change leaves the page's metadata as it was, so the title follows here.
  useEffect(() => {
    openToolRef.current = openTool;
    const tool = ALL_TOOLS.find((t) => t.id === openTool);
    document.title = tool ? toolPageTitle(tool) : SOLUTIONS_TITLE;
  }, [openTool]);

  useEffect(() => {
    const onPopState = () => {
      pushedEntryRef.current = false;
      if (closingRef.current) {
        closingRef.current = false;
        setOpenTool(null);
        return;
      }
      if (busyRef.current && openToolRef.current) {
        window.history.pushState(null, '', toolPath(openToolRef.current));
        pushedEntryRef.current = true;
        return;
      }
      const tool = toolAt(window.location.pathname);
      if (tool) setShownTool(tool);
      setOpenTool(tool);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const open = (id: string, file: File | null = null) => {
    window.history.pushState(null, '', toolPath(id));
    pushedEntryRef.current = true;
    setSheetFile((previous) => (file ? { file, key: (previous?.key ?? 0) + 1 } : null));
    setShownTool(id);
    setOpenTool(id);
  };

  const close = () => {
    if (pushedEntryRef.current) {
      pushedEntryRef.current = false;
      closingRef.current = true;
      window.history.back();
    } else {
      window.history.replaceState(null, '', SOLUTIONS_PATH);
      setOpenTool(null);
    }
  };

  const onBusyChange = (busy: boolean) => {
    busyRef.current = busy;
  };

  const onToolLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    open(id);
  };

  return (
    <div className="pb-16">
      <SolutionsHero onChooseTool={open} />
      <SolutionsToolRows onToolLinkClick={onToolLinkClick} />
      <section aria-labelledby="solutions-closing-title" className="mx-auto max-w-[880px] px-6 py-24 text-center min-[900px]:py-32">
        <h2 id="solutions-closing-title" className="text-[40px] leading-[1.05] font-bold tracking-[-0.03em] text-ink min-[900px]:text-[56px]">
          {SOLUTIONS_CLOSING.title}
        </h2>
        <p className="mt-5 text-lg text-ink-secondary">{SOLUTIONS_CLOSING.lede}</p>
        <Link href="/pricing" className={`${PRIMARY_PILL} mt-8`}>
          See pricing
        </Link>
      </section>
      <SideDrawer
        key={`${shownTool ?? 'none'}:${sheetFile?.key ?? 0}`}
        presentation="sheet"
        isOpen={openTool !== null}
        onClose={close}
        file={sheetFile?.file ?? null}
        toolId={shownTool}
        onBusyChange={onBusyChange}
      />
    </div>
  );
}
