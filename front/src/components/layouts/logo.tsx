import { clsx } from 'clsx';
import { Scissors } from 'lucide-react';

export function Logo({ className }: { className?: string }) {
  return (
    <div className={clsx('grid size-9 place-items-center rounded-lg bg-brand-500 text-stone-900', className)}>
      <Scissors className="size-5" aria-hidden />
    </div>
  );
}
