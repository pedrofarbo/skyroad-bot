'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore } from '../../lib/auth-store';
import { apiFetch } from '../../lib/api';
import { Navbar } from '../../components/layout/Navbar';
import Link from 'next/link';
import { toast } from 'sonner';
import styles from './strategies.module.css';

interface Strategy {
  id: string;
  name: string;
  type: string;
  symbol: string;
  timeframe: string;
  isActive: boolean;
  isPaper: boolean;
  createdAt: string;
}

const STRATEGY_TYPES = [
  {
    value: 'EMARSITrend',
    label: 'EMA RSI Trend',
    desc: 'Cruzamento de EMAs + RSI. Ideal para BTC em mercados de tendência.',
    bestFor: 'BTC · tendência',
  },
  {
    value: 'BollingerRSIReversion',
    label: 'Bollinger RSI Reversion',
    desc: 'Reversão à média por Bandas de Bollinger + RSI sobrevendido. Ideal para GOLD.',
    bestFor: 'GOLD · lateralização',
  },
  {
    value: 'MACDMomentum',
    label: 'MACD Momentum',
    desc: 'Cruzamento MACD com confirmação de tendência EMA50. Ideal para ETH.',
    bestFor: 'ETH · impulso',
  },
] as const;

type StrategyTypeValue = (typeof STRATEGY_TYPES)[number]['value'];

const strategySchema = z.object({
  name: z.string().min(1).max(60),
  type: z.enum(['EMARSITrend', 'BollingerRSIReversion', 'MACDMomentum']),
  symbol: z.enum(['BTCUSDT', 'ETHUSDT', 'PAXGUSDT']),
  timeframe: z.enum(['1m', '5m', '15m', '30m', '1h', '4h', '1d']),
});

type StrategyForm = z.infer<typeof strategySchema>;

const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'] as const;

function StrategyFormFields({
  register,
  errors,
  selectedType,
  setValue,
  submitLabel,
  isPending,
  onCancel,
}: {
  register: ReturnType<typeof useForm<StrategyForm>>['register'];
  errors: ReturnType<typeof useForm<StrategyForm>>['formState']['errors'];
  selectedType: StrategyTypeValue;
  setValue: ReturnType<typeof useForm<StrategyForm>>['setValue'];
  submitLabel: string;
  isPending: boolean;
  onCancel: () => void;
}) {
  return (
    <>
      <div>
        <p className={styles.field} style={{ marginBottom: 8 }}>
          <label>Tipo de Estratégia</label>
        </p>
        <div className={styles.strategyCards}>
          {STRATEGY_TYPES.map((st) => (
            <button
              key={st.value}
              type="button"
              className={
                selectedType === st.value
                  ? `${styles.strategyCard} ${styles.strategyCardActive}`
                  : styles.strategyCard
              }
              onClick={() => setValue('type', st.value as StrategyTypeValue)}
            >
              <span className={styles.strategyCardName}>{st.label}</span>
              <span className={styles.strategyCardDesc}>{st.desc}</span>
              <span className={styles.strategyCardDesc} style={{ marginTop: 4, fontStyle: 'italic' }}>
                Recomendado: {st.bestFor}
              </span>
            </button>
          ))}
        </div>
        {errors.type && <span className={styles.error}>{errors.type.message}</span>}
      </div>

      <div className={styles.formRow}>
        <div className={styles.field}>
          <label>Nome</label>
          <input {...register('name')} placeholder="Ex: BTC EMA-RSI 15m" />
          {errors.name && <span className={styles.error}>{errors.name.message}</span>}
        </div>
        <div className={styles.field}>
          <label>Símbolo</label>
          <select {...register('symbol')}>
            <option value="BTCUSDT">BTC/USDT</option>
            <option value="ETHUSDT">ETH/USDT</option>
            <option value="PAXGUSDT">GOLD/USDT</option>
          </select>
        </div>
        <div className={styles.field}>
          <label>Timeframe</label>
          <select {...register('timeframe')}>
            {TIMEFRAMES.map((tf) => (
              <option key={tf} value={tf}>{tf}</option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.formActions}>
        <button type="submit" className={styles.submitBtn} disabled={isPending}>
          {isPending ? 'Salvando...' : submitLabel}
        </button>
        <button type="button" className={styles.cancelBtn} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </>
  );
}

export default function StrategiesPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const init = useAuthStore((s) => s.init);
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();

  useEffect(() => { init(); }, [init]);

  const { data: strategies = [], isLoading } = useQuery<Strategy[]>({
    queryKey: ['strategies'],
    queryFn: () => apiFetch('/strategies'),
    enabled: !!token,
    refetchInterval: 15_000,
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/strategies/${id}/toggle`, { method: 'PATCH' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['strategies'] }),
  });

  const createMutation = useMutation({
    mutationFn: (data: StrategyForm) =>
      apiFetch('/strategies', {
        method: 'POST',
        body: JSON.stringify({ ...data, isPaper: true }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['strategies'] });
      setShowCreate(false);
      createForm.reset();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: StrategyForm }) =>
      apiFetch(`/strategies/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['strategies'] });
      setEditingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/strategies/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      const name = strategies.find((s) => s.id === id)?.name ?? 'Estratégia';
      void qc.invalidateQueries({ queryKey: ['strategies'] });
      setDeletingId(null);
      toast.success(`"${name}" excluída com sucesso`);
    },
    onError: () => {
      toast.error('Erro ao excluir a estratégia');
    },
  });

  const createForm = useForm<StrategyForm>({
    resolver: zodResolver(strategySchema),
    defaultValues: { type: 'EMARSITrend', symbol: 'BTCUSDT', timeframe: '15m' },
  });

  const editForm = useForm<StrategyForm>({
    resolver: zodResolver(strategySchema),
  });

  function startEdit(s: Strategy) {
    editForm.reset({
      name: s.name,
      type: s.type as StrategyTypeValue,
      symbol: s.symbol as StrategyForm['symbol'],
      timeframe: s.timeframe as StrategyForm['timeframe'],
    });
    setEditingId(s.id);
    setDeletingId(null);
  }

  const createSelectedType = createForm.watch('type');
  const editSelectedType = editForm.watch('type');

  return (
    <div className={styles.root}>
      <Navbar />
      <div className={styles.content}>
        <div className={styles.toolbar}>
          <h1 className={styles.title}>Estratégias</h1>
          <button
            className={styles.createBtn}
            onClick={() => { setShowCreate((v) => !v); setEditingId(null); }}
          >
            {showCreate ? '✕ Cancelar' : '+ Nova Estratégia'}
          </button>
        </div>

        {showCreate && (
          <form
            className={styles.form}
            onSubmit={createForm.handleSubmit((data) => createMutation.mutate(data))}
          >
            <StrategyFormFields
              register={createForm.register}
              errors={createForm.formState.errors}
              selectedType={createSelectedType}
              setValue={createForm.setValue}
              submitLabel="Criar Estratégia"
              isPending={createMutation.isPending}
              onCancel={() => { setShowCreate(false); createForm.reset(); }}
            />
            {createMutation.isError && (
              <p className={styles.error}>{(createMutation.error as Error).message}</p>
            )}
          </form>
        )}

        {isLoading ? (
          <p className={styles.empty}>Carregando...</p>
        ) : strategies.length === 0 ? (
          <p className={styles.empty}>Nenhuma estratégia criada</p>
        ) : (
          <div className={styles.grid}>
            {strategies.map((s) => (
              <div key={s.id} className={styles.card}>
                <div className={styles.cardHeader}>
                  <Link href={`/strategies/${s.id}`} className={styles.cardName}>{s.name}</Link>
                  <span className={s.isActive ? styles.activeBadge : styles.pausedBadge}>
                    {s.isActive ? 'ATIVO' : 'PAUSADO'}
                  </span>
                </div>

                <div className={styles.cardMeta}>
                  <span>{s.type}</span>
                  <span>{s.symbol.replace('USDT', '/USDT')}</span>
                  <span>{s.timeframe}</span>
                  <span className={s.isPaper ? styles.paper : styles.live}>
                    {s.isPaper ? 'PAPER' : 'LIVE'}
                  </span>
                </div>

                {editingId === s.id ? (
                  <form
                    className={styles.inlineForm}
                    onSubmit={editForm.handleSubmit((data) =>
                      updateMutation.mutate({ id: s.id, data })
                    )}
                  >
                    <StrategyFormFields
                      register={editForm.register}
                      errors={editForm.formState.errors}
                      selectedType={editSelectedType}
                      setValue={editForm.setValue}
                      submitLabel="Salvar"
                      isPending={updateMutation.isPending}
                      onCancel={() => setEditingId(null)}
                    />
                    {updateMutation.isError && (
                      <p className={styles.error}>{(updateMutation.error as Error).message}</p>
                    )}
                  </form>
                ) : deletingId === s.id ? (
                  <div className={styles.deleteConfirm}>
                    <p>Excluir <strong>{s.name}</strong>? Esta ação não pode ser desfeita.</p>
                    <div className={styles.deleteActions}>
                      <button
                        className={styles.deleteConfirmBtn}
                        onClick={() => deleteMutation.mutate(s.id)}
                        disabled={deleteMutation.isPending}
                      >
                        {deleteMutation.isPending ? 'Excluindo...' : 'Confirmar'}
                      </button>
                      <button
                        className={styles.cancelBtn}
                        onClick={() => setDeletingId(null)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={styles.cardActions}>
                    <button
                      className={s.isActive ? styles.pauseBtn : styles.activateBtn}
                      onClick={() => toggleMutation.mutate(s.id)}
                      disabled={toggleMutation.isPending}
                    >
                      {s.isActive ? '⏸ Pausar' : '▶ Ativar'}
                    </button>
                    <button
                      className={styles.editBtn}
                      onClick={() => startEdit(s)}
                    >
                      Editar
                    </button>
                    <button
                      className={styles.deleteBtn}
                      onClick={() => { setDeletingId(s.id); setEditingId(null); }}
                    >
                      Excluir
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
