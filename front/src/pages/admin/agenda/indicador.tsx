import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';

export function Indicador({ icone, rotulo, valor, detalhe }: { icone: ReactNode; rotulo: string; valor: string; detalhe?: string | null }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">{icone}</div>
      <div className="min-w-0">
        <p className="truncate text-xs text-stone-500">{rotulo}</p>
        <p className="text-lg font-semibold text-stone-900 tabular-nums">{valor}</p>
        {detalhe && <p className="text-xs text-stone-500">{detalhe}</p>}
      </div>
    </Card>
  );
}
