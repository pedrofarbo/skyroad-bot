import styles from './login.module.css';
import { LoginForm } from './LoginForm';

export default function LoginPage() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>Skyroad Bot</h1>
          <p className={styles.subtitle}>Automated Trading Dashboard</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
