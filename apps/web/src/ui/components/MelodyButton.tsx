import { useEffect, useRef, useState } from 'react';
import { parseRtttl } from '@office-games/shared';
import { playMelody, type MelodyPlayback } from '../../audio/melodyPlayer';
import { sk } from '../../i18n/sk';
import { Button } from './Button';

export function MelodyButton({ url }: { url: string }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const playback = useRef<MelodyPlayback | null>(null);

  useEffect(() => () => playback.current?.stop(), []);

  const stop = () => {
    playback.current?.stop();
    playback.current = null;
    setPlaying(false);
  };

  const toggle = async () => {
    if (playing) return stop();
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('melody not found');
      const melody = parseRtttl(await response.text());
      playback.current = playMelody(melody, stop);
      setPlaying(true);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  return (
    <>
      <Button variant="secondary" onClick={toggle} aria-pressed={playing}>
        {playing ? sk.game.stopMelody : sk.game.playMelody}
      </Button>
      {failed && <p role="alert">{sk.game.error}</p>}
    </>
  );
}
