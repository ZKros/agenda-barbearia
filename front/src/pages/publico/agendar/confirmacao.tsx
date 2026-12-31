import { CalendarCheck } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';

/** (27) 99999-0000 enquanto digita. */
function mascararTelefone(valor: string) {
  const d = valor.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

interface DadosCliente {
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail: string | null;
}

export function Confirmacao({ children, enviando, onConfirmar }: { children: ReactNode; enviando: boolean; onConfirmar: (c: DadosCliente) => void }) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [erros, setErros] = useState<Partial<Record<'nome' | 'telefone' | 'email', string>>>({});

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const novos: typeof erros = {};
    if (nome.trim().length < 2) novos.nome = 'Informe seu nome';
    const digitos = telefone.replace(/\D/g, '').length;
    if (digitos < 10 || digitos > 11) novos.telefone = 'Informe o telefone com DDD';
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) novos.email = 'E-mail inválido';
    setErros(novos);
    if (Object.keys(novos).length) return;
    onConfirmar({ clienteNome: nome.trim(), clienteTelefone: telefone, clienteEmail: email.trim() || null });
  };

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" error={erros.nome}>
          {(id) => <Input id={id} value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={100} error={erros.nome} />}
        </Field>
        <Field label="Celular (WhatsApp)" error={erros.telefone}>
          {(id) => (
            <Input
              id={id}
              value={telefone}
              onChange={(e) => setTelefone(mascararTelefone(e.target.value))}
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="(27) 99999-0000"
              error={erros.telefone}
            />
          )}
        </Field>
        <Field label="E-mail (opcional)" error={erros.email} className="sm:col-span-2">
          {(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={160} error={erros.email} />}
        </Field>
      </div>

      <div className="rounded-lg bg-stone-50 p-4">{children}</div>

      <Button type="submit" loading={enviando} className="h-12 w-full text-base">
        <CalendarCheck className="size-5" aria-hidden />
        Confirmar agendamento
      </Button>
    </form>
  );
}
