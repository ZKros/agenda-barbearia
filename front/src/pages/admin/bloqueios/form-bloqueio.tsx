import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { api } from '@/api';
import type { BloqueioInput } from '@/api/types';
import { useAuth } from '@/auth/auth';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useFuso, useProfissionais } from '@/lib/queries';
import { hojeNoFuso, paraInstante, somarDias } from '@/lib/tempo';

export function FormBloqueio({ onClose }: { onClose: () => void }) {
  const { usuario } = useAuth();
  const admin = usuario?.papel === 'ADMIN';
  const fuso = useFuso();
  const queryClient = useQueryClient();
  const profissionais = useProfissionais(admin);
  const hoje = hojeNoFuso(fuso);

  const [profissionalId, setProfissionalId] = useState<number | ''>(admin ? '' : (usuario?.profissionalId ?? ''));
  const [diaInteiro, setDiaInteiro] = useState(true);
  const [dataInicio, setDataInicio] = useState(hoje);
  const [dataFim, setDataFim] = useState(hoje);
  const [horaInicio, setHoraInicio] = useState('12:00');
  const [horaFim, setHoraFim] = useState('14:00');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const criar = useMutation({
    mutationFn: (input: BloqueioInput) => api.bloqueios.criar(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bloqueios'] });
      queryClient.invalidateQueries({ queryKey: ['agenda'] });
      queryClient.invalidateQueries({ queryKey: ['horarios'] });
      toast.success('Bloqueio criado');
      onClose();
    },
    onError: (e) => setErro(e.message),
  });

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (profissionalId === '') return setErro('Escolha o profissional');
    // Dia inteiro: da meia-noite do primeiro dia à meia-noite depois do último.
    const inicio = paraInstante(dataInicio, diaInteiro ? '00:00' : horaInicio, fuso);
    const fim = diaInteiro ? paraInstante(somarDias(dataFim, 1), '00:00', fuso) : paraInstante(dataFim, horaFim, fuso);
    if (!(inicio < fim)) return setErro('O fim deve ser depois do início');
    criar.mutate({ profissionalId, inicio: new Date(inicio).toISOString(), fim: new Date(fim).toISOString(), motivo: motivo.trim() || null });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Novo bloqueio"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button type="submit" form="form-bloqueio" loading={criar.isPending}>
            Bloquear
          </Button>
        </>
      }
    >
      <form id="form-bloqueio" onSubmit={enviar} className="grid gap-4 sm:grid-cols-2">
        {admin && (
          <Field label="Profissional" className="sm:col-span-2">
            {(id) => (
              <Select id={id} value={profissionalId} onChange={(e) => setProfissionalId(e.target.value ? Number(e.target.value) : '')}>
                <option value="">Escolha…</option>
                {profissionais.data
                  ?.filter((p) => p.ativo)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
        )}
        <label className="flex items-center gap-2 text-sm text-stone-700 sm:col-span-2">
          <input type="checkbox" checked={diaInteiro} onChange={(e) => setDiaInteiro(e.target.checked)} className="size-4 accent-brand-600" />
          Dia inteiro
        </label>
        <Field label="De">
          {(id) => (
            <div className="flex gap-2">
              <Input
                id={id}
                type="date"
                min={hoje}
                value={dataInicio}
                onChange={(e) => {
                  setDataInicio(e.target.value);
                  if (e.target.value > dataFim) setDataFim(e.target.value);
                }}
              />
              {!diaInteiro && <Input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} aria-label="Hora inicial" className="w-28!" />}
            </div>
          )}
        </Field>
        <Field label="Até">
          {(id) => (
            <div className="flex gap-2">
              <Input id={id} type="date" min={dataInicio} value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
              {!diaInteiro && <Input type="time" value={horaFim} onChange={(e) => setHoraFim(e.target.value)} aria-label="Hora final" className="w-28!" />}
            </div>
          )}
        </Field>
        <Field label="Motivo (opcional)" className="sm:col-span-2">
          {(id) => <Input id={id} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Férias, consulta médica…" />}
        </Field>
        {erro && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2" role="alert">
            {erro}
          </p>
        )}
      </form>
    </Modal>
  );
}
