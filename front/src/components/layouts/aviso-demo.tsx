import { isDemo } from '@/api';

export function AvisoDemo() {
  if (!isDemo) return null;
  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-800 sm:text-sm">
      Modo demonstração: os dados são fictícios e ficam salvos só neste navegador.
    </div>
  );
}
