import { useHostStore } from '../../host/hostStore';
import { sk } from '../../i18n/sk';
import { HostControl } from '../host/HostControl';
import { HostCreateSession } from '../host/HostCreateSession';
import { HostLogin } from '../host/HostLogin';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import styles from './HostPage.module.css';

export function HostPage() {
  const token = useHostStore((state) => state.token);
  const sessionId = useHostStore((state) => state.sessionId);

  return (
    <main className={styles.page}>
      {!token ? (
        <HostLogin />
      ) : sessionId ? (
        <HostControl token={token} sessionId={sessionId} />
      ) : (
        <HostCreateSession token={token} />
      )}
      <div className={styles.theme}>
        <span>{sk.theme.appearance}</span>
        <ThemeSwitcher />
      </div>
    </main>
  );
}
