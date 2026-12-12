import React from 'react';

export function PracticeMissionChip({name}: {name: string}) {
  return (
    <div data-testid="practice-mission-chip" aria-label={`Practice: ${name}`} className="flex h-11 max-w-[124px] flex-col justify-center rounded-2xl border-2 border-cyan-400/75 bg-slate-900/95 px-2 text-cyan-100 shadow-md">
      <span className="text-[10px] font-bold leading-tight text-cyan-300">Practice</span>
      <span className="truncate text-xs font-black leading-tight" title={name}>{name}</span>
    </div>
  );
}
