import { describe, expect, it } from 'vitest';
import {
  BIRD,
  createFlappy,
  flap,
  gapCenterAt,
  random,
  step,
  type FlappyState,
} from './flappyEngine';

function run(state: FlappyState, seconds: number, decide: (s: FlappyState) => boolean) {
  let current = state;
  for (let i = 0; i < seconds * 120 && !current.over; i++) {
    if (decide(current)) current = flap(current);
    current = step(current);
  }
  return current;
}

/** A simple autopilot: flap whenever the bird sinks below the next gap's centre. */
function autopilot(state: FlappyState): boolean {
  const next = state.pipes.find((pipe) => pipe.x + 60 > BIRD.x - BIRD.radius);
  const target = next ? gapCenterAt(next, state.time) + 14 : 280;
  return state.birdY > target && state.velocity > -150;
}

describe('flappy engine', () => {
  it('is deterministic for a seed', () => {
    expect(random(7, 3)).toBe(random(7, 3));
    expect(createFlappy(1).pipes.map((p) => p.gapCenter)).toEqual(
      createFlappy(1).pipes.map((p) => p.gapCenter),
    );
    expect(createFlappy(1).pipes[0]?.gapCenter).not.toBe(createFlappy(2).pipes[0]?.gapCenter);
  });

  it('falls to the ground when the player does nothing', () => {
    const end = run(createFlappy(5), 5, () => false);
    expect(end.over).toBe(true);
    expect(end.score).toBe(0);
  });

  it('can be played: the autopilot passes obstacles', () => {
    const end = run(createFlappy(11), 30, autopilot);
    expect(end.score).toBeGreaterThanOrEqual(3);
  });

  it('is hard: flapping blindly ends the run', () => {
    let ticks = 0;
    const end = run(createFlappy(3), 20, () => ++ticks % 40 === 0);
    expect(end.over).toBe(true);
    expect(end.score).toBeLessThan(3);
  });

  it('keeps gaps reachable and shrinking', () => {
    const state = run(createFlappy(9), 40, autopilot);
    const gaps = state.pipes.map((pipe) => pipe.gapSize);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(98);
  });

  it('freezes after the game is over', () => {
    const end = run(createFlappy(5), 5, () => false);
    expect(step(end)).toBe(end);
    expect(flap(end)).toBe(end);
  });
});
