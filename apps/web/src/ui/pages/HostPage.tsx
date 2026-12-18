import { useHostStore } from '../../host/hostStore';
import { HostControl } from '../host/HostControl';
import { sk } from '../../i18n/sk';
import { ButtonLink } from '../components/Button';
import { HostCreateSession } from '../host/HostCreateSession';
import { HostLogin } from '../host/HostLogin';
import styles from './HostPage.module.css';

export function HostPage() {
  const token = useHostStore((state) => state.token);
  const sessionId = useHostStore((state) => state.sessionId);

  return (
    <main className={styles.page}>
      {token && (
        <ButtonLink variant="ghost" to="/host/history" className={styles.history}>
          {sk.history.open}
        </ButtonLink>
      )}
      {!token ? (
        <HostLogin />
      ) : sessionId ? (
        <HostControl token={token} sessionId={sessionId} />
      ) : (
        <HostCreateSession token={token} />
      )}
    </main>
  );
}
