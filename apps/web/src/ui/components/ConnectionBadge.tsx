import type { ConnectionState } from '../../realtime/useRealtime';
import { sk } from '../../i18n/sk';
import styles from './ConnectionBadge.module.css';

export function ConnectionBadge({ state }: { state: ConnectionState }) {
  if (state === 'open') return null;
  return (
    <div role="status" className={styles.badge}>
      {sk.offline}
    </div>
  );
}
