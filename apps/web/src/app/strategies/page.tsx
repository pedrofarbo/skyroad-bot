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

const createSchema = z.object({
  name: z.string().min(1).max(60),
  symbol: z.enum(['BTCUSDT', 'ETHUSDT', 'PAXGUSDT']),
  timeframe: z.enum(['1m', '5m', '15m', '1h', '4h']),
});

type CreateForm = z.infer<typeof createSchema>;

export default function StrategiesPage() {
  const [showForm, setShowForm] = useState(false);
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
    mutationFn: (data: CreateForm) =>
      apiFetch('/strategies', {
        method: 'POST',
        body: JSON.stringify({ ...data, type: 'EMARSITrend', isPaper: true }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['strategies'] });
      setShowForm(false);
      reset();
    },
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { symbol: 'BTCUSDT', timeframe: '15m' },
  });

  return (
    <div className={styles.root}>
      <Navbar />
      <div className={styles.content}>
        <div className={styles.toolbar}>
          <h1 className={styles.title}>Estratégias</h1>
          <button className={styles.createBtn} onClick={() => setShowForm((v) => !v)}>
            {showForm ? '✕ Cancelar' : '+ Nova Estratégia'}
          </button>
        </div>

        {showForm && (
          <form
            className={styles.form}
            onSubmit={handleSubmit((data) => createMutation.mutate(data))}
          >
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
                  <option value="PAXGUSDT">PAXG/USDT</option>
                </select>
              </div>
              <div className={styles.field}>
                <label>Timeframe</label>
                <select {...register('timeframe')}>
                  <option value="1m">1m</option>
                  <option value="5m">5m</option>
                  <option value="15m">15m</option>
                  <option value="1h">1h</option>
                  <option value="4h">4h</option>
                </select>
              </div>
            </div>
            <p className={styles.typeNote}>Tipo: EMARSITrend (EMA 9/21/50 + RSI + ATR)</p>
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? 'Criando...' : 'Criar Estratégia'}
            </button>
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
                <button
                  className={s.isActive ? styles.pauseBtn : styles.activateBtn}
                  onClick={() => toggleMutation.mutate(s.id)}
                  disabled={toggleMutation.isPending}
                >
                  {s.isActive ? '⏸ Pausar' : '▶ Ativar'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
