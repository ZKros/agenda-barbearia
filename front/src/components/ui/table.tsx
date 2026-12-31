import { clsx } from 'clsx';
import type { ReactNode } from 'react';

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return <th className={clsx('border-b border-stone-200 bg-stone-50 px-4 py-3 text-xs font-semibold tracking-wide text-stone-500 uppercase', className)}>{children}</th>;
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={clsx('border-b border-stone-100 px-4 py-3', className)}>{children}</td>;
}
