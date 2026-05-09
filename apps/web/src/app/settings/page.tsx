'use client';

import { useEffect } from 'react';
import { useAuthStore } from '../../lib/auth-store';
import { Navbar } from '../../components/layout/Navbar';
import styles from './settings.module.css';

export default function SettingsPage() {
  const init = useAuthStore((s) => s.init);

  useEffect(() => { init(); }, [init]);

  return (
    <div className={styles.root}>
      <Navbar />
      <div className={styles.content}>
        <h1 className={styles.title}>Configurações</h1>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Conexões de Exchange</h2>
          <p className={styles.note}>
            Gerencie suas API keys da Binance Testnet aqui.
            As chaves são armazenadas criptografadas com AES-256-GCM.
          </p>
          <div className={styles.comingSoon}>
            Implementado na Fase 8 — Hardening
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Notificações</h2>
          <p className={styles.note}>
            Configure Telegram e Discord para alertas em tempo real.
          </p>
          <div className={styles.comingSoon}>
            Implementado na Fase 8 — Hardening
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Autenticação 2FA</h2>
          <p className={styles.note}>
            Habilite TOTP para proteger sua conta com segundo fator.
          </p>
          <div className={styles.comingSoon}>
            Implementado na Fase 8 — Hardening
          </div>
        </section>
      </div>
    </div>
  );
}
