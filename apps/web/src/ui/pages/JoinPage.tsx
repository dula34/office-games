import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import type { SessionOverviewView } from '@office-games/shared';
import { ApiError } from '../../api/client';
import { playerApi } from '../../api/playerApi';
import { sk } from '../../i18n/sk';
import { usePlayerStore } from '../../player/playerStore';
import { pickAvatar } from '@office-games/shared';
import { AvatarPicker } from '../components/AvatarPicker';
import { Button } from '../components/Button';
import { TeamLabel } from '../components/TeamRoster';
import { Screen } from '../components/Screen';
import styles from './JoinPage.module.css';

const PIN_LENGTH = 6;

type TeamChoice = { kind: 'team'; teamId: string } | { kind: 'new' } | { kind: 'any' };

export function JoinPage() {
  const identity = usePlayerStore((state) => state.identity);
  const [params] = useSearchParams();
  const scannedPin = params.get('pin');
  // A scanned QR code for another game must not resume the stored (older) game.
  const isOtherGame = scannedPin !== null && scannedPin !== identity?.pin;
  return identity && !isOtherGame ? <Navigate to="/play" replace /> : <JoinForm />;
}

function JoinForm() {
  const navigate = useNavigate();
  const setIdentity = usePlayerStore((state) => state.setIdentity);
  const [params] = useSearchParams();
  const [pin, setPin] = useState((params.get('pin') ?? '').replace(/\D/g, '').slice(0, PIN_LENGTH));
  const [name, setName] = useState('');
  const [choice, setChoice] = useState<TeamChoice>({ kind: 'any' });
  const [teamName, setTeamName] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [lobby, setLobby] = useState<SessionOverviewView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLobby(null);
    setChoice({ kind: 'any' });
    if (pin.length !== PIN_LENGTH) return setError(null);

    let cancelled = false;
    playerApi.lobby(pin).then(
      (result) => {
        if (cancelled) return;
        setError(result.status === 'FINISHED' ? sk.join.sessionFinished : null);
        setLobby(result);
      },
      (failure: unknown) => {
        if (!cancelled) {
          setError(
            failure instanceof ApiError && failure.status === 404
              ? sk.join.sessionNotFound
              : sk.game.error,
          );
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [pin]);

  const submit = async () => {
    if (!lobby || lobby.status === 'FINISHED') return;
    if (name.trim() === '') return setError(sk.join.needName);
    if (choice.kind === 'new' && teamName.trim() === '') return setError(sk.join.needTeamName);

    setBusy(true);
    try {
      const { player, playerToken, session } = await playerApi.join({
        pin,
        name: name.trim(),
        ...(lobby.teamSelection === 'PLAYERS' &&
          choice.kind === 'team' && { teamId: choice.teamId }),
        ...(lobby.teamSelection === 'PLAYERS' &&
          choice.kind === 'new' && {
            createTeam: { name: teamName.trim(), avatar: freeAvatar },
          }),
      });
      setIdentity({
        sessionId: session.id,
        pin: session.pin,
        playerId: player.id,
        name: player.name,
        token: playerToken,
        teamId: player.teamId,
      });
      navigate('/play');
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : sk.game.error);
      setBusy(false);
    }
  };

  const takenAvatars = lobby?.teams.map((team) => team.avatar) ?? [];
  const freeAvatar =
    avatar !== null && !takenAvatars.includes(avatar) ? avatar : pickAvatar(takenAvatars);

  const choosing =
    lobby !== null && lobby.status !== 'FINISHED' && lobby.teamSelection === 'PLAYERS';

  return (
    <Screen fit>
      <header className={styles.header}>
        <span className={styles.brand}>{sk.brand}</span>
        <h1 className={styles.title}>{sk.join.title}</h1>
        <p className={styles.subtitle}>{sk.join.subtitle}</p>
      </header>

      <label className={styles.field}>
        <span>{sk.join.pin}</span>
        <input
          className={styles.pin}
          inputMode="numeric"
          autoComplete="off"
          maxLength={PIN_LENGTH}
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
        />
      </label>

      <label className={styles.field}>
        <span>{sk.join.name}</span>
        <input
          className={styles.name}
          maxLength={30}
          autoComplete="nickname"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>

      {choosing && (
        <fieldset className={styles.teams}>
          <legend>
            {sk.join.pickTeam}
            <span className={styles.legendHint}> · {sk.join.teamsHint(lobby.maxTeamSize)}</span>
          </legend>

          {lobby.teams.map((team) => {
            const full = lobby.maxTeamSize !== null && team.memberCount >= lobby.maxTeamSize;
            const picked = choice.kind === 'team' && choice.teamId === team.id;
            return (
              <button
                key={team.id}
                type="button"
                role="radio"
                aria-checked={picked}
                disabled={full}
                className={picked ? styles.teamPicked : styles.team}
                onClick={() => setChoice({ kind: 'team', teamId: team.id })}
              >
                <TeamLabel
                  team={team}
                  detail={
                    full ? sk.join.teamFull : sk.join.teamCount(team.memberCount, lobby.maxTeamSize)
                  }
                />
              </button>
            );
          })}

          <button
            type="button"
            role="radio"
            aria-checked={choice.kind === 'new'}
            className={choice.kind === 'new' ? styles.teamPicked : styles.team}
            onClick={() => setChoice({ kind: 'new' })}
          >
            <span>{sk.join.newTeam}</span>
          </button>
          {choice.kind === 'new' && (
            <AvatarPicker value={freeAvatar} taken={takenAvatars} onChange={setAvatar} />
          )}
          {choice.kind === 'new' && (
            <label className={styles.field}>
              <span>{sk.join.newTeamName}</span>
              <input
                className={styles.name}
                maxLength={30}
                placeholder={sk.join.newTeamHint}
                value={teamName}
                onChange={(event) => setTeamName(event.target.value)}
              />
            </label>
          )}

          <button
            type="button"
            role="radio"
            aria-checked={choice.kind === 'any'}
            className={choice.kind === 'any' ? styles.teamPicked : styles.team}
            onClick={() => setChoice({ kind: 'any' })}
          >
            <span className={styles.stack}>
              <span>{sk.join.anyTeam}</span>
              <span className={styles.count}>{sk.join.anyTeamHint}</span>
            </span>
          </button>
        </fieldset>
      )}

      {lobby && lobby.status !== 'FINISHED' && lobby.teamSelection === 'AUTO' && (
        <p className={styles.info}>{sk.join.autoTeams}</p>
      )}

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <Button
        className={styles.submit}
        disabled={busy || !lobby || lobby.status === 'FINISHED'}
        onClick={submit}
      >
        {sk.join.submit}
      </Button>
    </Screen>
  );
}
