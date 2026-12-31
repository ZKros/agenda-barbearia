import { Scissors } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { isDemo } from '@/api';
import { useAuth } from '@/auth/auth';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { useEstabelecimento } from '@/lib/queries';

const CONTAS_DEMO = [
  { rotulo: 'Administrador', email: 'admin@demo.dev', senha: 'admin123' },
  { rotulo: 'Profissional (Carlos)', email: 'carlos@demo.dev', senha: 'carlos123' },
];

export function LoginPage() {
  const { usuario, entrar } = useAuth();
  const { data: estab } = useEstabelecimento();
  const navigate = useNavigate();
  const location = useLocation();
  const destino = (location.state as { from?: string } | null)?.from ?? '/admin';

  const [email, setEmail] = useState(isDemo ? CONTAS_DEMO[0]!.email : '');
  const [senha, setSenha] = useState(isDemo ? CONTAS_DEMO[0]!.senha : '');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to={destino} replace />;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await entrar({ email, senha });
      navigate(destino, { replace: true });
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível entrar');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-stone-900 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center text-white">
          <div className="mb-3 grid size-12 place-items-center rounded-xl bg-brand-500 text-stone-900">
            <Scissors className="size-6" aria-hidden />
          </div>
          <h1 className="text-xl font-semibold">{estab?.nome}</h1>
          <p className="text-sm text-stone-400">Área da equipe</p>
        </div>

        <form onSubmit={enviar} className="space-y-4 rounded-xl bg-white p-6 shadow-xl">
          <Field label="E-mail">
            {(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />}
          </Field>
          <Field label="Senha">
            {(id) => <Input id={id} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />}
          </Field>
          {erro && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {erro}
            </p>
          )}
          <Button type="submit" loading={enviando} className="w-full">
            Entrar
          </Button>

          {isDemo && (
            <div className="border-t border-stone-100 pt-4">
              <p className="mb-2 text-xs font-medium text-stone-500">Contas de demonstração</p>
              <div className="flex flex-wrap gap-2">
                {CONTAS_DEMO.map((c) => (
                  <button
                    key={c.email}
                    type="button"
                    onClick={() => {
                      setEmail(c.email);
                      setSenha(c.senha);
                    }}
                    className="rounded-md bg-stone-100 px-2.5 py-1 text-xs text-stone-700 hover:bg-stone-200"
                  >
                    {c.rotulo}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        <Link to="/" className="mt-4 block text-center text-sm text-stone-400 hover:text-white">
          ← Voltar para o agendamento
        </Link>
      </div>
    </div>
  );
}
