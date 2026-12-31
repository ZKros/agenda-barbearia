import { clsx } from 'clsx';
import type { ReactNode } from 'react';

export function Badge({ tone = 'slate', children }: { tone?: 'slate' | 'red' | 'green' | 'amber'; children: ReactNode }) {
  const tones = {
    slate: 'bg-stone-100 text-stone-600',
    red: 'bg-red-50 text-red-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
  };
  return <span className={clsx('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>;
}
