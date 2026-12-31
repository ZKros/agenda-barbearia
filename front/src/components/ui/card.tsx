import { clsx } from 'clsx';
import type { ReactNode } from 'react';

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx('min-w-0 rounded-xl border border-stone-200 bg-white shadow-sm', className)}>{children}</div>;
}
