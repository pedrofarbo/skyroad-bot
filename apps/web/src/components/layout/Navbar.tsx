'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '../../lib/auth-store';
import styles from './navbar.module.css';

const NAV_LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/strategies', label: 'Estratégias' },
  { href: '/trades', label: 'Trades' },
  { href: '/positions', label: 'Posições' },
  { href: '/settings', label: 'Configurações' },
];

export function Navbar({ wsConnected = false }: { wsConnected?: boolean }) {
  const pathname = usePathname();
  const logout = useAuthStore((s) => s.logout);

  return (
    <nav className={styles.nav}>
      <span className={styles.logo}>Skyroad</span>
      <div className={styles.links}>
        {NAV_LINKS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={pathname.startsWith(href) ? styles.active : styles.link}
          >
            {label}
          </Link>
        ))}
      </div>
      <div className={styles.right}>
        <span className={styles.badge} data-ok={wsConnected}>
          <span className={styles.dot} data-ok={wsConnected} />
          WS
        </span>
        <button className={styles.logoutBtn} onClick={logout}>
          Sair
        </button>
      </div>
    </nav>
  );
}
