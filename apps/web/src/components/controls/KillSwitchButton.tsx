'use client';

import { useState } from 'react';
import { apiFetch } from '../../lib/api';
import styles from './kill-switch.module.css';

interface KillSwitchButtonProps {
  halted: boolean;
  onToggle?: (halted: boolean) => void;
}

export function KillSwitchButton({ halted, onToggle }: KillSwitchButtonProps) {
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const handleClick = async () => {
    if (!halted && !confirm) {
      setConfirm(true);
      setTimeout(() => setConfirm(false), 3000);
      return;
    }

    setLoading(true);
    setConfirm(false);
    try {
      if (halted) {
        await apiFetch('/system/resume', { method: 'POST' });
        onToggle?.(false);
      } else {
        await apiFetch('/system/halt', { method: 'POST' });
        onToggle?.(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      className={halted ? styles.resume : confirm ? styles.confirmHalt : styles.halt}
      onClick={() => void handleClick()}
      disabled={loading}
    >
      {loading ? '...' : halted ? '▶ RETOMAR' : confirm ? 'CONFIRMAR HALT?' : '⏹ HALT'}
    </button>
  );
}
