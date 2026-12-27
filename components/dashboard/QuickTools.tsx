"use client";

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useDashboard } from '@/app/dashboard/layout';
import Link from 'next/link';
import { ALL_TOOLS, Tool } from '@/lib/tools';
import ToolIcon from '@/components/shared/ToolIcon';

let stableShuffledIds: string[] | null = null;

export default function QuickTools() {
  const { openDrawer, user } = useDashboard();
  const [displayTools, setDisplayTools] = useState<Tool[]>([]);

  const buildDisplay = (starredIds: string[]) => {
    if (!stableShuffledIds) {
      stableShuffledIds = ALL_TOOLS.map(t => t.id).sort(() => Math.random() - 0.5);
    }

    const starred = ALL_TOOLS.filter(t => starredIds.includes(t.id));
    const unstarred = stableShuffledIds
      .map(id => ALL_TOOLS.find(t => t.id === id)!)
      .filter(t => t && !starredIds.includes(t.id));
      
    setDisplayTools([...starred, ...unstarred].slice(0, 5));
  };

  // Load from DB on mount when user is known
  useEffect(() => {
    if (!user?._id) return;
    fetch('/api/user/starred')
      .then(r => r.ok ? r.json() : null)
      .then(data => buildDisplay(data?.starredTools ?? []))
      .catch(() => buildDisplay([]));
  }, [user?._id]);

  // Listen for live updates from Tools Library (same tab)
  useEffect(() => {
    const onUpdate = (e: Event) => {
      const ids = (e as CustomEvent<string[]>).detail;
      buildDisplay(ids);
    };
    window.addEventListener('starredToolsUpdated', onUpdate);
    return () => window.removeEventListener('starredToolsUpdated', onUpdate);
  }, []);

  const handleToolClick = (id: string) => {
    openDrawer(null, id);
  };

  return (
    <div className="mt-8">
      <div className="flex justify-between items-center mb-4">
        <p className="font-bold text-[15px] text-[#111827]">Quick Tools</p>
        <Link href="/dashboard/library" className="text-xs font-medium text-brand-strong hover:underline flex items-center gap-1">
          View All &rarr;
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {displayTools.map((tool) => (
          <motion.button
            key={tool.id}
            onClick={() => handleToolClick(tool.id)}
            whileHover={{ y: -4, boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}
            className="bg-white border border-[#edf1f7] rounded-xl p-4 flex flex-col items-start gap-2 hover:border-brand-tint-strong text-left transition-all cursor-pointer shadow-[0_1px_4px_rgba(0,0,0,0.01)]"
          >
            <ToolIcon 
              toolName={tool.title} 
              containerClassName="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0" 
              iconClassName="w-4.5 h-4.5" 
            />
            <div>
              <p className="text-xs font-bold text-[#111827]">{tool.title}</p>
              <p className="text-[10px] text-[#6b7280] mt-0.5 leading-tight">{tool.desc}</p>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
