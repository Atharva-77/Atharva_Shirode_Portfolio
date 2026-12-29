import { MathUtils, Vector3 } from 'three'
import { DRONE_HEIGHT, TOWER_HEIGHT, toWorld, type ZoneId } from './layout'

/** Length of the tour. Change this to speed it up or slow it down. */
export const TOUR_SECONDS = 28
/** The keyframes below are laid out on a 20-second timeline. */
const TIMELINE = 20

interface Key {
  t: number
  cam: Vector3
  look: Vector3
  drone: Vector3
}
const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
const H = DRONE_HEIGHT

const KEYS: Key[] = [
  { t: 0, cam: v(34, 21, 44), look: v(0, 1, 2), drone: v(5, H, 24) },
  { t: 3.2, cam: toWorld('hub', [4, 4.4, 17]), look: toWorld('hub', [0, 6.4, -4]), drone: toWorld('hub', [2.4, H, 7]) },
  { t: 5, cam: toWorld('hub', [-8, 5.4, 12]), look: toWorld('hub', [-3, 6.4, -4]), drone: toWorld('hub', [-6, H, 1]) },
  { t: 7.4, cam: toWorld('tower', [4, 3.4, 14]), look: toWorld('tower', [0, 4, 0]), drone: toWorld('tower', [-4.6, H, 5.5]) },
  { t: 9.8, cam: toWorld('tower', [-2, TOWER_HEIGHT - 2, 13]), look: toWorld('tower', [0, TOWER_HEIGHT * 0.58, 0]), drone: toWorld('tower', [4.6, H, 5]) },
  { t: 12.2, cam: toWorld('arcade', [-8, 4.4, 12]), look: toWorld('arcade', [-4, 2.6, 0]), drone: toWorld('arcade', [-5, H, 5.4]) },
  { t: 14.6, cam: toWorld('arcade', [7, 3.8, 11]), look: toWorld('arcade', [4, 2.6, 0]), drone: toWorld('arcade', [5, H, 5.4]) },
  { t: 17.2, cam: toWorld('terminal', [1.8, 3.2, 8.6]), look: toWorld('terminal', [0, 2.8, 0]), drone: toWorld('terminal', [-3.6, H, 3.6]) },
  { t: TIMELINE, cam: v(0, 6.6, 44), look: v(0, 6.4, 0), drone: v(0, H, 21) },
]

type Track = 'cam' | 'look' | 'drone'

/** Finite-difference tangent; the ends are at rest so the shot eases in and out. */
function tangent(i: number, track: Track, axis: 'x' | 'y' | 'z') {
  if (i === 0 || i === KEYS.length - 1) return 0
  const a = KEYS[i - 1]
  const b = KEYS[i + 1]
  return (b[track][axis] - a[track][axis]) / (b.t - a.t)
}

/** Cubic Hermite spline through the keyframes, sampled at time t (seconds). */
export function sampleTour(time: number, track: Track, out: Vector3) {
  const t = MathUtils.clamp((time / TOUR_SECONDS) * TIMELINE, 0, TIMELINE)
  let i = 0
  while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++
  const a = KEYS[i]
  const b = KEYS[i + 1]
  const dt = b.t - a.t
  const u = (t - a.t) / dt
  const u2 = u * u
  const u3 = u2 * u
  for (const axis of ['x', 'y', 'z'] as const) {
    out[axis] =
      (2 * u3 - 3 * u2 + 1) * a[track][axis] +
      (u3 - 2 * u2 + u) * dt * tangent(i, track, axis) +
      (-2 * u3 + 3 * u2) * b[track][axis] +
      (u3 - u2) * dt * tangent(i + 1, track, axis)
  }
  return out
}

export function tourZone(time: number): ZoneId | null {
  const t = (time / TOUR_SECONDS) * TIMELINE
  if (t < 1.8) return null
  if (t < 6) return 'hub'
  if (t < 11) return 'tower'
  if (t < 15.8) return 'arcade'
  if (t < 18.4) return 'terminal'
  return null
}
