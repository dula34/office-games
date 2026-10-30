import { useEffect, useRef } from 'react';
import { sk } from '../i18n/sk';
import {
  BIRD,
  PIPE_WIDTH,
  STEP_SECONDS,
  WORLD,
  createFlappy,
  flap,
  gapCenterAt,
  step,
  type FlappyState,
} from './flappyEngine';
import styles from './FlappyCanvas.module.css';

const CRASH_PAUSE_MS = 700;
const MAX_FRAME_SECONDS = 0.05;
const PIXEL_RATIO = 2;

export interface FlappyResult {
  score: number;
  durationMs: number;
}

interface FlappyCanvasProps {
  seed: number;
  onGameOver: (result: FlappyResult) => void;
}

interface Palette {
  background: string;
  bird: string;
  pipe: string;
  pipeEdge: string;
  text: string;
}

function readPalette(element: HTMLElement): Palette {
  const css = getComputedStyle(element);
  const read = (name: string) => css.getPropertyValue(name).trim();
  return {
    background: read('--surface-2'),
    bird: read('--gold'),
    pipe: read('--primary'),
    pipeEdge: read('--line'),
    text: read('--text'),
  };
}

/** Tap, click or press Space to flap. The run ends on the first collision. */
export function FlappyCanvas({ seed, onGameOver }: FlappyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reportRef = useRef(onGameOver);
  reportRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const palette = readPalette(canvas);
    let state: FlappyState = createFlappy(seed);
    let started = false;
    let reported = false;
    let frame = 0;
    let last = 0;
    let accumulator = 0;
    let crashTimer: number | undefined;

    const press = () => {
      if (state.over) return;
      started = true;
      state = flap(state);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.code === 'ArrowUp') {
        event.preventDefault();
        press();
      }
    };
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', press);

    const tick = (now: number) => {
      const elapsed = Math.min(MAX_FRAME_SECONDS, (now - last) / 1000);
      last = now;
      if (started) {
        accumulator += elapsed;
        while (accumulator >= STEP_SECONDS && !state.over) {
          state = step(state);
          accumulator -= STEP_SECONDS;
        }
      }
      draw(context, state, palette, started);
      if (state.over && !reported) {
        reported = true;
        const result = { score: state.score, durationMs: Math.round(state.time * 1000) };
        crashTimer = window.setTimeout(() => reportRef.current(result), CRASH_PAUSE_MS);
      }
      if (!reported || state.over) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame((now) => {
      last = now;
      tick(now);
    });

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(crashTimer);
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', press);
    };
  }, [seed]);

  return (
    <canvas
      ref={canvasRef}
      className={styles.canvas}
      width={WORLD.width * PIXEL_RATIO}
      height={WORLD.height * PIXEL_RATIO}
      aria-label={sk.bonus.canvasLabel}
    />
  );
}

function draw(
  context: CanvasRenderingContext2D,
  state: FlappyState,
  palette: Palette,
  started: boolean,
): void {
  context.setTransform(PIXEL_RATIO, 0, 0, PIXEL_RATIO, 0, 0);
  context.fillStyle = palette.background;
  context.fillRect(0, 0, WORLD.width, WORLD.height);

  for (const pipe of state.pipes) {
    const center = gapCenterAt(pipe, state.time);
    const top = center - pipe.gapSize / 2;
    const bottom = center + pipe.gapSize / 2;
    context.fillStyle = palette.pipe;
    context.strokeStyle = palette.pipeEdge;
    context.lineWidth = 2;
    context.fillRect(pipe.x, 0, PIPE_WIDTH, top);
    context.strokeRect(pipe.x, 0, PIPE_WIDTH, top);
    context.fillRect(pipe.x, bottom, PIPE_WIDTH, WORLD.height - bottom);
    context.strokeRect(pipe.x, bottom, PIPE_WIDTH, WORLD.height - bottom);
  }

  const tilt = Math.max(-0.5, Math.min(0.9, state.velocity / 600));
  context.save();
  context.translate(BIRD.x, state.birdY);
  context.rotate(tilt);
  context.fillStyle = palette.bird;
  context.beginPath();
  context.arc(0, 0, BIRD.radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = palette.background;
  context.beginPath();
  context.arc(4, -3, 3, 0, Math.PI * 2);
  context.fill();
  context.restore();

  context.fillStyle = palette.text;
  context.textAlign = 'center';
  context.font = '700 40px system-ui, sans-serif';
  context.fillText(String(state.score), WORLD.width / 2, 56);
  if (!started) {
    context.font = '600 18px system-ui, sans-serif';
    context.fillText(sk.bonus.tapToStart, WORLD.width / 2, WORLD.height / 2 + 70);
  }
}
