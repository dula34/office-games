/** Pure, deterministic physics of the bonus game: a deliberately hard Flappy-style run. */

export const WORLD = { width: 360, height: 560 } as const;
export const BIRD = { x: 90, radius: 12 } as const;
export const PIPE_WIDTH = 54;
export const STEP_SECONDS = 1 / 120;

const GRAVITY = 1500;
const FLAP_VELOCITY = -400;
const MAX_FALL_SPEED = 620;
const START_SPEED = 150;
const MAX_SPEED = 245;
const SPEED_PER_OBSTACLE = 4;
const SPACING = 205;
const FIRST_PIPE_X = 400;
const START_GAP = 132;
const MIN_GAP = 98;
const GAP_SHRINK_PER_OBSTACLE = 3;
const MARGIN = 70;
/** Obstacles before the gaps start moving up and down. */
const STILL_OBSTACLES = 3;
const MAX_SWAY = 42;

export interface Pipe {
  x: number;
  gapCenter: number;
  gapSize: number;
  sway: number;
  swayPhase: number;
  passed: boolean;
}

export interface FlappyState {
  seed: number;
  time: number;
  birdY: number;
  velocity: number;
  pipes: Pipe[];
  spawned: number;
  score: number;
  over: boolean;
}

/** Deterministic pseudo-random number in [0, 1) for the given seed and index. */
export function random(seed: number, index: number): number {
  let t = (seed + index * 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createFlappy(seed: number): FlappyState {
  return spawnPipes({
    seed,
    time: 0,
    birdY: WORLD.height / 2,
    velocity: 0,
    pipes: [],
    spawned: 0,
    score: 0,
    over: false,
  });
}

export function flap(state: FlappyState): FlappyState {
  return state.over ? state : { ...state, velocity: FLAP_VELOCITY };
}

export function currentSpeed(score: number): number {
  return Math.min(MAX_SPEED, START_SPEED + score * SPEED_PER_OBSTACLE);
}

/** Vertical centre of the gap right now (gaps sway once the run gets going). */
export function gapCenterAt(pipe: Pipe, time: number): number {
  return pipe.gapCenter + pipe.sway * Math.sin(time * 2 + pipe.swayPhase);
}

export function step(state: FlappyState, dt: number = STEP_SECONDS): FlappyState {
  if (state.over) return state;
  const time = state.time + dt;
  const velocity = Math.min(MAX_FALL_SPEED, state.velocity + GRAVITY * dt);
  const birdY = state.birdY + velocity * dt;
  const dx = currentSpeed(state.score) * dt;

  let score = state.score;
  const pipes = state.pipes
    .map((pipe) => {
      const x = pipe.x - dx;
      const passed = pipe.passed || x + PIPE_WIDTH < BIRD.x - BIRD.radius;
      if (passed && !pipe.passed) score += 1;
      return { ...pipe, x, passed };
    })
    .filter((pipe) => pipe.x + PIPE_WIDTH > -10);

  const moved = spawnPipes({ ...state, time, birdY, velocity, pipes, score });
  return { ...moved, over: collides(moved) };
}

function spawnPipes(state: FlappyState): FlappyState {
  const pipes = [...state.pipes];
  let spawned = state.spawned;
  while (pipes.length === 0 || (pipes[pipes.length - 1] as Pipe).x < WORLD.width + 20) {
    const last = pipes[pipes.length - 1];
    const gapSize = Math.max(MIN_GAP, START_GAP - spawned * GAP_SHRINK_PER_OBSTACLE);
    const sway = spawned < STILL_OBSTACLES ? 0 : Math.min(MAX_SWAY, 14 + spawned * 3);
    const room = WORLD.height - 2 * MARGIN - gapSize - 2 * sway;
    pipes.push({
      x: last ? last.x + SPACING : FIRST_PIPE_X,
      gapCenter: MARGIN + sway + gapSize / 2 + random(state.seed, spawned) * Math.max(0, room),
      gapSize,
      sway,
      swayPhase: random(state.seed, spawned + 10_000) * Math.PI * 2,
      passed: false,
    });
    spawned += 1;
  }
  return { ...state, pipes, spawned };
}

function collides(state: FlappyState): boolean {
  if (state.birdY - BIRD.radius < 0 || state.birdY + BIRD.radius > WORLD.height) return true;
  return state.pipes.some((pipe) => {
    const overlapsX = BIRD.x + BIRD.radius > pipe.x && BIRD.x - BIRD.radius < pipe.x + PIPE_WIDTH;
    if (!overlapsX) return false;
    const center = gapCenterAt(pipe, state.time);
    const top = center - pipe.gapSize / 2;
    const bottom = center + pipe.gapSize / 2;
    return state.birdY - BIRD.radius < top || state.birdY + BIRD.radius > bottom;
  });
}
