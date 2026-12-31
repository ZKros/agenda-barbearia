import { AlertTriangle } from 'lucide-react';
import { Button } from './button';

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <AlertTriangle className="mb-3 size-10 text-red-400" aria-hidden />
      <p className="font-medium text-stone-700">Não foi possível carregar os dados</p>
      <p className="mt-1 max-w-sm text-sm text-stone-500">{error instanceof Error ? error.message : 'Erro inesperado'}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}
