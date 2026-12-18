import type { SessionReportView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { Card } from '../components/Card';
import { TeamAvatar } from '../components/TeamAvatar';
import { formatDate, highlightText, playedText } from './historyFormat';
import { QuestionTable } from './QuestionTable';
import styles from './History.module.css';

function TeamName({ name, avatar }: { name: string; avatar: string }) {
  return (
    <span className={styles.teamCell}>
      <TeamAvatar avatar={avatar} size="sm" />
      {name}
    </span>
  );
}

/** The full statistics of one game: highlights, teams, players, questions, games and bonus. */
export function SessionReport({ report }: { report: SessionReportView }) {
  const { summary } = report;
  return (
    <>
      <p className={styles.note}>
        {formatDate(summary.createdAtMs)} · PIN {summary.pin} · {playedText(summary)} ·{' '}
        {sk.history.teams(summary.teamCount)} · {sk.history.players(summary.playerCount)} ·{' '}
        {sk.history.answers(summary.answered, summary.accuracyPct)}
      </p>

      {report.highlights.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{sk.history.sections.highlights}</h2>
          <ul className={styles.highlights}>
            {report.highlights.map((highlight, index) => (
              <li key={index}>
                <Card className={styles.highlight}>
                  {highlight.teamAvatar && <TeamAvatar avatar={highlight.teamAvatar} size="sm" />}
                  <span>{highlightText(highlight)}</span>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{sk.history.sections.teams}</h2>
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>{sk.history.columns.team}</th>
                <th className={styles.num}>{sk.history.columns.score}</th>
                <th className={styles.num}>{sk.history.columns.correct}</th>
                <th className={styles.num}>{sk.history.columns.wrong}</th>
                <th className={styles.num}>{sk.history.columns.missed}</th>
                <th className={styles.num}>{sk.history.columns.accuracy}</th>
                <th className={styles.num}>{sk.history.columns.streak}</th>
                <th className={styles.num}>{sk.history.columns.members}</th>
              </tr>
            </thead>
            <tbody>
              {report.teams.map((team) => (
                <tr key={team.teamId}>
                  <td>{team.rank}.</td>
                  <td>
                    <TeamName name={team.name} avatar={team.avatar} />
                  </td>
                  <td className={styles.num}>{team.score}</td>
                  <td className={styles.num}>{team.correct}</td>
                  <td className={styles.num}>{team.wrong}</td>
                  <td className={styles.num}>{team.expired}</td>
                  <td className={styles.num}>{team.accuracyPct} %</td>
                  <td className={styles.num}>{team.bestStreak}</td>
                  <td className={styles.num}>{team.members}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{sk.history.sections.players}</h2>
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{sk.history.columns.player}</th>
                <th>{sk.history.columns.team}</th>
                <th className={styles.num}>{sk.history.columns.correct}</th>
                <th className={styles.num}>{sk.history.columns.wrong}</th>
                <th className={styles.num}>{sk.history.columns.accuracy}</th>
                <th className={styles.num}>{sk.history.columns.points}</th>
                <th className={styles.num}>{sk.history.columns.speed}</th>
                <th className={styles.num}>{sk.history.columns.streak}</th>
              </tr>
            </thead>
            <tbody>
              {report.players.map((player) => (
                <tr key={player.playerId}>
                  <td>{player.name}</td>
                  <td>
                    {player.teamName && (
                      <TeamName name={player.teamName} avatar={player.teamAvatar} />
                    )}
                  </td>
                  <td className={styles.num}>{player.correct}</td>
                  <td className={styles.num}>{player.wrong}</td>
                  <td className={styles.num}>{player.accuracyPct} %</td>
                  <td className={styles.num}>{player.points}</td>
                  <td className={styles.num}>+{player.speedBonus}</td>
                  <td className={styles.num}>{player.bestStreak}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{sk.history.sections.questions}</h2>
        <QuestionTable questions={report.questions} />
      </section>

      <div className={styles.columns}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{sk.history.sections.games}</h2>
          <div className={styles.scroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{sk.history.columns.game}</th>
                  <th className={styles.num}>{sk.history.columns.attempts}</th>
                  <th className={styles.num}>{sk.history.columns.success}</th>
                  <th className={styles.num}>{sk.history.columns.points}</th>
                </tr>
              </thead>
              <tbody>
                {report.games.map((game) => (
                  <tr key={game.gameId}>
                    <td>{game.gameTitle}</td>
                    <td className={styles.num}>{game.attempts}</td>
                    <td className={styles.num}>{game.correctPct} %</td>
                    <td className={styles.num}>{game.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {report.bonus.length > 0 && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{sk.history.sections.bonus}</h2>
            <div className={styles.scroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{sk.history.columns.team}</th>
                    <th className={styles.num}>{sk.history.columns.bonusAttempts}</th>
                    <th className={styles.num}>{sk.history.columns.bonusTotal}</th>
                    <th className={styles.num}>{sk.history.columns.bonusBest}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.bonus.map((entry) => (
                    <tr key={entry.teamName}>
                      <td>
                        <TeamName name={entry.teamName} avatar={entry.teamAvatar} />
                      </td>
                      <td className={styles.num}>{entry.attempts}</td>
                      <td className={styles.num}>{entry.totalScore}</td>
                      <td className={styles.num}>{entry.bestScore}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
