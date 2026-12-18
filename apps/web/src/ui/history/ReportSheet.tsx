import type { SessionReportView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { formatDate, highlightText, playedText, questionLabel } from './historyFormat';
import styles from './ReportSheet.module.css';

const MAX_HIGHLIGHTS = 8;
const MAX_PLAYERS = 6;
const MAX_QUESTIONS = 3;
const MIN_ATTEMPTS = 2;

/**
 * A compact one-page summary of a game. It is hidden on screen and is the only thing printed, so
 * "Save as PDF" in the print dialog gives a single A4 page.
 */
export function ReportSheet({ report }: { report: SessionReportView }) {
  const { summary, teams, players, highlights, questions, bonus } = report;
  const compared = questions.filter((question) => question.attempts >= MIN_ATTEMPTS);
  const hardest = compared.slice(0, MAX_QUESTIONS);
  const easiest = compared.slice(-MAX_QUESTIONS).reverse();

  return (
    <article className={styles.sheet} aria-hidden="true">
      <header className={styles.header}>
        <h1>Office Games · {sk.history.report.title}</h1>
        <p>
          {formatDate(summary.createdAtMs)} · PIN {summary.pin} · {playedText(summary)} ·{' '}
          {sk.history.teams(summary.teamCount)} · {sk.history.players(summary.playerCount)} ·{' '}
          {sk.history.answers(summary.answered, summary.accuracyPct)}
        </p>
      </header>

      <section>
        <h2>{sk.history.sections.teams}</h2>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>{sk.history.columns.team}</th>
              <th>{sk.history.columns.score}</th>
              <th>{sk.history.columns.correct}</th>
              <th>{sk.history.columns.wrong}</th>
              <th>{sk.history.columns.missed}</th>
              <th>{sk.history.columns.accuracy}</th>
              <th>{sk.history.columns.streak}</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((team) => (
              <tr key={team.teamId}>
                <td>{team.rank}.</td>
                <td>{team.name}</td>
                <td>{team.score}</td>
                <td>{team.correct}</td>
                <td>{team.wrong}</td>
                <td>{team.expired}</td>
                <td>{team.accuracyPct} %</td>
                <td>{team.bestStreak}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className={styles.columns}>
        <section>
          <h2>{sk.history.sections.highlights}</h2>
          <ul>
            {highlights.slice(0, MAX_HIGHLIGHTS).map((highlight, index) => (
              <li key={index}>{highlightText(highlight)}</li>
            ))}
          </ul>
        </section>

        <section>
          <h2>{sk.history.sections.players}</h2>
          <table>
            <thead>
              <tr>
                <th>{sk.history.columns.player}</th>
                <th>{sk.history.columns.correct}</th>
                <th>{sk.history.columns.accuracy}</th>
                <th>{sk.history.columns.points}</th>
              </tr>
            </thead>
            <tbody>
              {players.slice(0, MAX_PLAYERS).map((player) => (
                <tr key={player.playerId}>
                  <td>
                    {player.name} <span className={styles.dim}>({player.teamName})</span>
                  </td>
                  <td>{player.correct}</td>
                  <td>{player.accuracyPct} %</td>
                  <td>{player.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {compared.length > 0 && (
        <div className={styles.columns}>
          <section>
            <h2>{sk.history.insights.hardest}</h2>
            <ol>
              {hardest.map((question) => (
                <li key={question.questionId}>
                  {questionLabel(question)}{' '}
                  <span className={styles.dim}>({question.correctPct} %)</span>
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h2>{sk.history.insights.easiest}</h2>
            <ol>
              {easiest.map((question) => (
                <li key={question.questionId}>
                  {questionLabel(question)}{' '}
                  <span className={styles.dim}>({question.correctPct} %)</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      {bonus.length > 0 && (
        <section>
          <h2>{sk.history.sections.bonus}</h2>
          <p>
            {bonus
              .map(
                (entry) =>
                  `${entry.teamName}: ${entry.totalScore} (${sk.history.columns.bonusBest.toLowerCase()} ${entry.bestScore})`,
              )
              .join(' · ')}
          </p>
        </section>
      )}
    </article>
  );
}
