'use client';

import styles from './dashboard.module.css';

export default function DashboardPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.logo}>Skyroad Bot</h1>
        <div className={styles.statusBar}>
          <StatusBadge label="API" status="ok" />
          <StatusBadge label="WS" status="ok" />
          <StatusBadge label="MODE" value="PAPER" color="paper" />
          <KillSwitchPlaceholder />
        </div>
      </header>

      <section className={styles.cards}>
        <MetricCard label="Equity" value="R$ —" />
        <MetricCard label="P&L Hoje" value="—" />
        <MetricCard label="P&L Semana" value="—" />
        <MetricCard label="Trades Hoje" value="—" />
        <MetricCard label="Drawdown" value="—" />
      </section>

      <div className={styles.body}>
        <div className={styles.chartPlaceholder}>
          <p>Chart (lightweight-charts) — Fase 5</p>
        </div>
        <div className={styles.sidebar}>
          <div className={styles.sideCard}>
            <h3>Posições Abertas</h3>
            <p className={styles.empty}>Nenhuma posição</p>
          </div>
          <div className={styles.sideCard}>
            <h3>Últimos Sinais</h3>
            <p className={styles.empty}>Aguardando sinais</p>
          </div>
        </div>
      </div>
    </main>
  );
}

function StatusBadge({ label, status, value, color }: {
  label: string;
  status?: string;
  value?: string;
  color?: string;
}) {
  const dot = status === 'ok' ? 'var(--color-success)' : 'var(--color-danger)';
  const textColor = color === 'paper' ? 'var(--color-paper)' : 'var(--color-text-muted)';
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: textColor }}>
      {status && <span style={{ width: 7, height: 7, borderRadius: '50%', background: dot, display: 'inline-block' }} />}
      <strong>{label}</strong>
      {value && <span>{value}</span>}
    </span>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.metricCard}>
      <span className={styles.metricLabel}>{label}</span>
      <span className={styles.metricValue}>{value}</span>
    </div>
  );
}

function KillSwitchPlaceholder() {
  return (
    <button
      style={{
        background: 'var(--color-danger)',
        border: 'none',
        borderRadius: 6,
        color: '#fff',
        fontWeight: 700,
        fontSize: 12,
        padding: '4px 12px',
        cursor: 'pointer',
      }}
      onClick={() => alert('Kill switch — implementado na Fase 5')}
    >
      ⏹ HALT
    </button>
  );
}
