import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { useResource } from '../../hooks/useResource';
import { sk } from '../../i18n/sk';
import { Button, ButtonLink } from '../components/Button';
import { Chip } from '../components/Chip';
import { useConfirm } from '../components/ConfirmDialog';
import { HistoryList } from '../history/HistoryList';
import { QuestionInsights } from '../history/QuestionInsights';
import { ReportSheet } from '../history/ReportSheet';
import { SessionReport } from '../history/SessionReport';
import styles from './HistoryPage.module.css';
import tabStyles from '../history/History.module.css';

export function HistoryPage() {
  const token = useHostStore((state) => state.token);
  const { sessionId } = useParams<{ sessionId: string }>();
  if (!token) return <Navigate to="/host" replace />;
  return sessionId ? (
    <ReportScreen token={token} sessionId={sessionId} />
  ) : (
    <ListScreen token={token} />
  );
}

type Tab = 'games' | 'questions';

function ListScreen({ token }: { token: string }) {
  const [tab, setTab] = useState<Tab>('games');
  const history = useResource(() => hostApi.history(token), [token]);
  const insights = useResource(() => hostApi.questionInsights(token), [token]);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>{sk.history.title}</h1>
        <ButtonLink variant="ghost" to="/host" className={styles.back}>
          ‹ {sk.history.back}
        </ButtonLink>
      </header>
      <div className={tabStyles.tabs} role="tablist">
        {(['games', 'questions'] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={tab === key ? tabStyles.tabActive : tabStyles.tab}
            onClick={() => setTab(key)}
          >
            {sk.history.tabs[key]}
          </button>
        ))}
      </div>
      {tab === 'games' && (
        <>
          <p className={tabStyles.note}>{sk.history.retention}</p>
          {history.data ? (
            <HistoryList items={history.data.items} />
          ) : (
            <p role="status">{history.error ? sk.history.error : sk.history.loading}</p>
          )}
        </>
      )}
      {tab === 'questions' &&
        (insights.data ? (
          <QuestionInsights insights={insights.data} />
        ) : (
          <p role="status">{insights.error ? sk.history.error : sk.history.loading}</p>
        ))}
    </main>
  );
}

function ReportScreen({ token, sessionId }: { token: string; sessionId: string }) {
  const report = useResource(() => hostApi.historyReport(token, sessionId), [token, sessionId]);
  const confirm = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const data = report.data;

  if (deleted) return <Navigate to="/host/history" replace />;

  const act = async (work: () => Promise<unknown>, after: () => void) => {
    setError(null);
    try {
      await work();
      after();
    } catch {
      setError(sk.history.actionError);
    }
  };

  const protect = (value: boolean) =>
    act(() => hostApi.setProtected(token, sessionId, value), report.reload);

  return (
    <>
      <main className={`${styles.page} ${styles.screenOnly}`}>
        <header className={styles.header}>
          <h1 className={styles.title}>{sk.history.report.title}</h1>
          <ButtonLink variant="ghost" to="/host/history" className={styles.back}>
            ‹ {sk.history.backToList}
          </ButtonLink>
        </header>

        {!data && <p role="status">{report.error ? sk.history.error : sk.history.loading}</p>}
        {data && (
          <>
            <div className={tabStyles.actions}>
              <Button className={tabStyles.small} onClick={() => window.print()}>
                {sk.history.report.export}
              </Button>
              <Button
                variant="secondary"
                className={tabStyles.small}
                onClick={() => void protect(!data.summary.protected)}
              >
                {data.summary.protected ? sk.history.unprotect : sk.history.protect}
              </Button>
              <Button
                variant="secondary"
                className={tabStyles.small}
                onClick={() =>
                  confirm.ask(
                    {
                      title: sk.history.deleteTitle,
                      message: data.summary.protected
                        ? sk.history.deleteProtectedMessage
                        : sk.history.deleteMessage,
                      confirmLabel: sk.history.deleteConfirm,
                      danger: true,
                    },
                    () =>
                      void act(
                        () => hostApi.deleteGame(token, sessionId),
                        () => setDeleted(true),
                      ),
                  )
                }
              >
                {sk.history.delete}
              </Button>
              {data.summary.protected && <Chip tone="warn">{sk.history.protected}</Chip>}
            </div>
            <p className={tabStyles.note}>{sk.history.report.exportHint}</p>
            {error && (
              <p role="alert" className={tabStyles.error}>
                {error}
              </p>
            )}
            <SessionReport report={data} />
          </>
        )}
        {confirm.dialog}
      </main>
      {data && <ReportSheet report={data} />}
    </>
  );
}
