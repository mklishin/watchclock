import * as THREE from 'three';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export type Pose = { x: number; y: number; arm: number; pinky: number; size: number };

// landmarks -> screen pixels (same crop as object-fit: cover)
export function measure(lm: NormalizedLandmark[], vw: number, vh: number, sw: number, sh: number): Pose {
  const k = Math.max(sw / vw, sh / vh);
  const p = (i: number) => new THREE.Vector2((lm[i].x - 0.5) * vw * k, (0.5 - lm[i].y) * vh * k);
  const wrist = p(0);
  const dir = p(5).add(p(9)).add(p(13)).add(p(17)).multiplyScalar(0.25).sub(wrist); // whole palm: steadier than one finger
  const size = Math.max(p(5).distanceTo(p(17)), dir.length() * 0.65);
  const arm = Math.atan2(dir.y, dir.x);
  const pos = wrist.addScaledVector(dir.normalize(), -size * 0.28);
  const side = p(17).sub(p(5));
  return { x: pos.x, y: pos.y, arm, pinky: Math.atan2(side.y, side.x), size };
}

const wrap = (a: number, period: number) => a - period * Math.round(a / period);

export function createFollower() {
  let goal: Pose | undefined, now: { x: number; y: number; top: number; size: number } | undefined;
  let hits = 0, jumps = 0, seen = -1e9, stillSince = 0, first = 0, anchor: Pose | undefined;
  return {
    reset() { goal = now = anchor = undefined; hits = jumps = 0; },
    push(p: Pose, t: number) {
      if (t - seen > 900) this.reset();
      // a single wild frame is ignored; a real jump repeats and is accepted
      if (goal && Math.hypot(p.x - goal.x, p.y - goal.y) > goal.size * 1.5 && ++jumps < 3) return;
      jumps = 0; seen = t; goal = p; hits++;
      if (hits === 1) first = t;
      // the rest timer restarts while the hand is still travelling
      if (!anchor || Math.hypot(p.x - anchor.x, p.y - anchor.y) > p.size * 0.18) { anchor = p; stillSince = t; }
    },
    step(dt: number) {
      if (!goal || hits < 3) return;
      // first placement only: wait until the hand rests 0.45 s (2 s at most for shaky hands)
      if (!now && seen - stillSince < 450 && seen - first < 2000) return;
      const across = goal.arm + Math.PI / 2; // 12-6 lies across the arm
      if (!now) {
        // choose which end is 12 once: screen-up, or pinky side if the arm is upright
        const s = Math.sin(across);
        const flip = Math.abs(s) > 0.35 ? s < 0 : Math.cos(across - goal.pinky) < 0;
        now = { x: goal.x, y: goal.y, size: goal.size, top: across + (flip ? Math.PI : 0) };
      }
      const turn = wrap(across - now.top, Math.PI); // never a half turn while tracking
      const far = Math.hypot(goal.x - now.x, goal.y - now.y) / now.size;
      const ease = (rate: number) => 1 - Math.exp(-dt * rate);
      const a = ease(8 + 40 * Math.min(far, 1)); // calm when still, locked when moving
      now.x += (goal.x - now.x) * a; now.y += (goal.y - now.y) * a;
      now.top += turn * ease(8 + 20 * Math.min(Math.abs(turn), 1));
      now.size += (goal.size - now.size) * ease(5);
      return now;
    },
  };
}

export function isThumbUp(lm: NormalizedLandmark[], vw: number, vh: number) {
  const d = (a: number, b: number) => Math.hypot((lm[a].x - lm[b].x) * vw, (lm[a].y - lm[b].y) * vh);
  const folded = [8, 12, 16, 20].every(tip => d(tip, 0) < d(tip - 2, 0)); // four fingers bent
  const up = (lm[2].y - lm[4].y) * vh > d(2, 4) * 0.8; // thumb points up
  return folded && up && d(4, 5) > d(0, 5) * 0.5; // thumb sticks out
}
