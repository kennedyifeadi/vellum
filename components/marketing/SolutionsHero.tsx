"use client";

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { ALL_TOOLS } from '@/lib/tools';
import type { ToolId } from '@/lib/tool-limits';
import { fileExtension, toolsForFile } from '@/lib/tool-file-types';
import { SOLUTIONS_HERO } from '@/lib/solutions-pages';
import { PRIMARY_PILL } from '@/components/marketing/marketingStyles';

const ACCEPTED_KINDS = 'PDF, Word, images, video and HTML';

const KB = 1024;
const MB = 1024 * KB;

function formatFileSize(bytes: number): string {
  if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
  if (bytes >= KB) return `${Math.round(bytes / KB)} KB`;
  return `${bytes} bytes`;
}

function unsupportedMessage(name: string): string {
  const extension = fileExtension(name);
  const kind = extension ? `${extension} files` : 'files without an extension';
  return `Vellum can't work with ${kind} yet. It takes ${ACCEPTED_KINDS}.`;
}

function toolTitle(id: ToolId): string {
  return ALL_TOOLS.find((tool) => tool.id === id)?.title ?? id;
}

type SolutionsHeroProps = {
  /** Opens the tool's sheet with the file already in it. */
  onChooseTool: (toolId: ToolId, file: File) => void;
};

/** Solutions' opening: a drop zone that suggests the tools for a visitor's file, read only by its name. */
export default function SolutionsHero({ onChooseTool }: SolutionsHeroProps) {
  const [file, setFile] = useState<File | null>(null);
  const focusAfterChangeRef = useRef(false);
  const answerRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // The zone and the suggestions replace each other, so focus follows to whichever is shown.
  useEffect(() => {
    if (!focusAfterChangeRef.current) return;
    focusAfterChangeRef.current = false;
    (file ? answerRef.current : inputRef.current)?.focus();
  }, [file]);

  const take = (chosen: File | undefined) => {
    if (!chosen) return;
    focusAfterChangeRef.current = true;
    setFile(chosen);
  };

  const reset = () => {
    focusAfterChangeRef.current = true;
    setFile(null);
  };

  return (
    <section className="marketing-hero mx-auto max-w-[1040px] px-6 pt-16 pb-12 text-center sm:pt-24">
      <h1 className="mx-auto max-w-[960px] text-[44px] leading-[1.05] font-bold tracking-[-0.035em] text-ink sm:text-[64px] lg:text-[80px]">
        {SOLUTIONS_HERO.title}
      </h1>
      <p className="mx-auto mt-6 max-w-[640px] text-lg leading-relaxed text-ink-secondary sm:text-xl">
        {SOLUTIONS_HERO.lede}
      </p>

      <div className="mx-auto mt-12 max-w-[880px]">
        {file ? (
          <FileSuggestions file={file} answerRef={answerRef} onChooseTool={onChooseTool} onReset={reset} />
        ) : (
          <DropZone inputRef={inputRef} onFile={take} />
        )}
      </div>

      <p className="mt-8 text-sm text-ink-muted">
        <Link
          href="/solutions#tools"
          className="inline-flex min-h-11 items-center rounded-full px-3 font-medium text-ink-secondary underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
        >
          Or browse all {ALL_TOOLS.length} tools
        </Link>
      </p>
    </section>
  );
}

type DropZoneProps = {
  inputRef: React.RefObject<HTMLInputElement | null>;
  onFile: (file: File | undefined) => void;
};

function DropZone({ inputRef, onFile }: DropZoneProps) {
  const [dragging, setDragging] = useState(false);
  const formatsId = useId();

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    onFile(e.dataTransfer.files[0]);
  };

  return (
    <label
      data-testid="solutions-drop-zone"
      data-dragging={dragging || undefined}
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`flex min-h-[280px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[28px] border-2 px-6 py-10 transition-colors focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-focus-ring ${
        dragging ? 'border-solid border-brand-strong bg-brand-tint' : 'border-dashed border-brand-strong/40 bg-surface-muted hover:border-brand-strong/70'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        aria-label="Choose a file"
        aria-describedby={formatsId}
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <svg aria-hidden="true" className="h-10 w-10 text-brand-strong" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 16V4" />
        <path d="M7 9l5-5 5 5" />
        <path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
      </svg>
      <span className="text-xl font-semibold text-ink">{dragging ? 'Let go to drop it' : 'Drop a file here'}</span>
      <span id={formatsId} className="text-sm text-ink-muted">
        {ACCEPTED_KINDS}
      </span>
      <span aria-hidden="true" className={`${PRIMARY_PILL} mt-3`}>
        Choose a file
      </span>
    </label>
  );
}

type FileSuggestionsProps = {
  file: File;
  /** Takes focus when the file arrives: the question, or why the file can't be used. */
  answerRef: React.RefObject<HTMLElement | null>;
  onChooseTool: (toolId: ToolId, file: File) => void;
  onReset: () => void;
};

function FileSuggestions({ file, answerRef, onChooseTool, onReset }: FileSuggestionsProps) {
  const tools = toolsForFile(file.name);
  const extension = fileExtension(file.name);
  const focusTarget = (element: HTMLElement | null) => {
    answerRef.current = element;
  };

  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center rounded-[28px] bg-surface-muted px-6 py-10">
      <div className="flex max-w-full items-center gap-3 text-left">
        <span className="shrink-0 rounded-md bg-brand-tint px-2 py-1 font-mono text-xs font-semibold text-brand-strong">
          {extension ? extension.slice(1).toUpperCase() : 'FILE'}
        </span>
        <span className="min-w-0">
          <span className="block font-semibold text-ink wrap-anywhere">{file.name}</span>
          <span className="block text-sm text-ink-muted">{formatFileSize(file.size)}</span>
        </span>
      </div>

      {tools.length > 0 ? (
        <>
          <h2 ref={focusTarget} tabIndex={-1} className="mt-8 text-xl font-semibold text-ink focus:outline-none">
            What do you want to do with it?
          </h2>
          <ul className="mt-5 flex flex-wrap justify-center gap-3">
            {tools.map((id) => (
              <li key={id}>
                <button type="button" onClick={() => onChooseTool(id, file)} className={PRIMARY_PILL}>
                  {toolTitle(id)}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p ref={focusTarget} tabIndex={-1} className="mt-8 max-w-[520px] text-lg text-ink-secondary focus:outline-none">
          {unsupportedMessage(file.name)}
        </p>
      )}

      <button
        type="button"
        onClick={onReset}
        className="mt-6 inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-brand-strong hover:text-brand-hover hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
      >
        Use a different file
      </button>
    </div>
  );
}
