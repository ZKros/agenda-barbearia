import { clsx } from 'clsx';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface EtapaProps {
  numero: number;
  titulo: string;
  aberta: boolean;
  bloqueada?: boolean;
  resumo?: string | null;
  onAlterar?: () => void;
  children: ReactNode;
}

export function Etapa({ numero, titulo, aberta, bloqueada, resumo, onAlterar, children }: EtapaProps) {
  const feita = !!resumo && !aberta;
  return (
    <Card className={clsx('overflow-hidden transition', bloqueada && 'opacity-50')}>
      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
        <span
          className={clsx(
            'grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold',
            feita ? 'bg-emerald-600 text-white' : aberta ? 'bg-stone-900 text-white' : 'bg-stone-200 text-stone-500',
          )}
        >
          {feita ? <Check className="size-4" aria-hidden /> : numero}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-stone-900">{titulo}</h2>
          {feita && <p className="truncate text-sm text-stone-500">{resumo}</p>}
        </div>
        {feita && onAlterar && (
          <Button variant="ghost" size="sm" onClick={onAlterar}>
            Alterar
          </Button>
        )}
      </div>
      {aberta && !bloqueada && <div className="border-t border-stone-100 px-4 py-4 sm:px-5">{children}</div>}
    </Card>
  );
}
