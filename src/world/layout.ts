import { CatmullRomCurve3, Vector3 } from 'three'
import { jobs, projects } from '../data/profile'

export type ZoneId = 'hub' | 'tower' | 'arcade' | 'terminal'
type V3 = [number, number, number]

export const COLORS = {
  night: '#0a1024',
  floor: '#1a2344',
  stone: '#2b3763',
  stoneDark: '#1b2446',
  metal: '#46558a',
  amber: '#ffb45e',
  mint: '#6fe3c4',
  coral: '#ff7a68',
  phosphor: '#8dff9a',
  paper: '#f3ead9',
}

export interface Pose {
  /** Camera position and target. */
  cam: Vector3
  look: Vector3
  /** Where the drone parks, and which way it faces. */
  park: Vector3
  yaw: number
}

export interface Zone {
  id: ZoneId
  label: string
  hint: string
  color: string
  /** World centre on the ground plane. */
  pos: [number, number]
  /** Y rotation; the zone's local +z faces the visitor. */
  facing: number
  radius: number
}

const HUB: [number, number] = [0, 13]
const faceHub = (x: number, z: number) => Math.atan2(HUB[0] - x, HUB[1] - z)

export const ZONES: Record<ZoneId, Zone> = {
  hub: { id: 'hub', label: 'Hero Hub', hint: 'Say hello', color: COLORS.amber, pos: HUB, facing: 0, radius: 9 },
  tower: { id: 'tower', label: 'Experience Tower', hint: 'Work history', color: COLORS.mint, pos: [-21, -3], facing: faceHub(-21, -3), radius: 10 },
  arcade: { id: 'arcade', label: 'Project Arcade', hint: 'GitHub projects', color: COLORS.coral, pos: [0, -20], facing: 0, radius: 11 },
  terminal: { id: 'terminal', label: 'Resume Terminal', hint: 'Read or download', color: COLORS.phosphor, pos: [21, -3], facing: faceHub(21, -3), radius: 8 },
}
export const ZONE_ORDER: ZoneId[] = ['hub', 'tower', 'arcade', 'terminal']

export const ISLAND_RADIUS = 36
export const DRIVE_RADIUS = 32.5
export const DRONE_HEIGHT = 1.25
export const MAX_HEIGHT = 18

/** Converts a point in a zone's local space to world space. */
export function toWorld(id: ZoneId, [x, y, z]: V3): Vector3 {
  const { pos, facing } = ZONES[id]
  const c = Math.cos(facing)
  const s = Math.sin(facing)
  return new Vector3(pos[0] + x * c + z * s, y, pos[1] - x * s + z * c)
}

/* ---------- things inside the zones (local coordinates) ---------- */

export const PEDESTALS: V3[] = projects.map((_, i) => {
  const off = i - (projects.length - 1) / 2
  return [off * 5, 0, Math.abs(off) * 1.1]
})

/** Card centres on the tower, index 0 (newest) at the top. */
export const TOWER_CARDS: V3[] = jobs.map((_, i) => {
  const fromBottom = jobs.length - 1 - i
  return [fromBottom % 2 ? 3.1 : -3.1, 3 + fromBottom * 2.9, 1.5]
})
export const TOWER_HEIGHT = 3 + jobs.length * 2.9 + 1.2

/* ---------- camera poses ---------- */

function pose(id: ZoneId, cam: V3, look: V3, park: V3): Pose {
  return { cam: toWorld(id, cam), look: toWorld(id, look), park: toWorld(id, park), yaw: ZONES[id].facing }
}

/** Where to look from when a zone (and optionally one item in it) is selected. */
export function getPose(zone: ZoneId, item: number | null, portrait = false): Pose {
  // On wide screens the item sits left of centre, leaving room for its card.
  const side = portrait ? 0 : 1.5
  if (zone === 'hub') return pose('hub', [0, 4.6, 19.5], [0, 5.2, -4], [5.6, DRONE_HEIGHT, 5])
  if (zone === 'terminal') return pose('terminal', [2.6, 3.4, 10.5], [0.4, 2.9, 0], [-3.4, DRONE_HEIGHT, 4])
  if (zone === 'tower') {
    const c = item === null ? undefined : TOWER_CARDS[item]
    if (c) return pose('tower', [c[0] + side, c[1] + 0.5, 10], [c[0] + side, c[1], 0], [-4.6, DRONE_HEIGHT, 5.5])
    return pose('tower', [2, 6.4, 18.5], [0, TOWER_HEIGHT * 0.46, 0], [-4.6, DRONE_HEIGHT, 5.5])
  }
  const p = item === null ? undefined : PEDESTALS[item]
  if (p) return pose('arcade', [p[0] + side, 3.6, p[2] + 8.2], [p[0] + side, 2.4, p[2]], [p[0] - 2.2, DRONE_HEIGHT, p[2] + 1.8])
  return pose('arcade', [0, 5.4, 17], [0, 2.9, 0], [0, DRONE_HEIGHT, 6.5])
}

/* ---------- pathways ---------- */

const at = (id: ZoneId, p: V3) => toWorld(id, p)
const curve = (...pts: Vector3[]) => new CatmullRomCurve3(pts)

export const PATHS: { curve: CatmullRomCurve3; color: string }[] = [
  { color: COLORS.mint, curve: curve(new Vector3(-4.5, 0, 12), new Vector3(-9, 0, 9), new Vector3(-12, 0, 4), at('tower', [0, 0, 4.5])) },
  { color: COLORS.phosphor, curve: curve(new Vector3(4.5, 0, 12), new Vector3(9, 0, 9), new Vector3(12, 0, 4), at('terminal', [0, 0, 4.5])) },
  { color: COLORS.amber, curve: curve(new Vector3(0, 0, 8.4), new Vector3(0, 0, 2), new Vector3(0, 0, -6), at('arcade', [0, 0, 6.6])) },
  { color: COLORS.coral, curve: curve(at('tower', [3.4, 0, 3.4]), new Vector3(-14, 0, -8), new Vector3(-9, 0, -11.5), at('arcade', [-3.4, 0, 6.2])) },
  { color: COLORS.coral, curve: curve(at('terminal', [-3.4, 0, 3.4]), new Vector3(14, 0, -8), new Vector3(9, 0, -11.5), at('arcade', [3.4, 0, 6.2])) },
]

/** Position along each path, chosen so no lamp stands in front of a zone's camera. */
const LAMP_SPOTS = [[0.2, 0.5], [0.2, 0.5], [0.1, 0.38], [0.25, 0.56], [0.25, 0.56]]

/** Streetlamps line the paths on alternating sides. */
export const LAMPS: { pos: Vector3; angle: number }[] = PATHS.flatMap(({ curve: c }, pi) =>
  LAMP_SPOTS[pi].map((t, i) => {
    const p = c.getPointAt(t)
    const tan = c.getTangentAt(t)
    const side = (i + pi) % 2 ? 1 : -1
    const n = new Vector3(-tan.z * side, 0, tan.x * side).normalize()
    return { pos: p.addScaledVector(n, 2.1), angle: Math.atan2(-n.x, -n.z) }
  }),
)

/** Round obstacles: x, z, radius, top. The drone can fly over them. */
export const COLLIDERS: [number, number, number, number][] = [
  [ZONES.tower.pos[0], ZONES.tower.pos[1], 2.7, TOWER_HEIGHT + 2.9],
  [ZONES.terminal.pos[0], ZONES.terminal.pos[1], 3, 6.5],
  ...PEDESTALS.map((p): [number, number, number, number] => {
    const w = toWorld('arcade', p)
    return [w.x, w.z, 1.9, 4.8]
  }),
  ...LAMPS.map(({ pos }): [number, number, number, number] => [pos.x, pos.z, 0.75, 4.6]),
]

/** Half-width of the arcade sign's posts. */
export const ARCADE_HALF = Math.max(8, ((projects.length - 1) / 2) * 5 + 2.6)

/** Raised obstacles the drone can meet in the air: min and max corners. */
export const BOXES: [V3, V3][] = [
  [[-7, 6, 8.4], [7, 13, 9.8]], // the name
  [[-ARCADE_HALF - 0.7, 5.3, -23.4], [ARCADE_HALF + 0.7, 7.1, -22.6]], // the arcade sign
]

/* ---------- deterministic scatter ---------- */

export function rng(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pathSamples = PATHS.flatMap((p) => p.curve.getSpacedPoints(24))

/** Random spots on the island that keep clear of zones and paths. */
export function scatter(count: number, seed: number, minR: number, maxR: number) {
  const rand = rng(seed)
  const out: { x: number; z: number; s: number; r: number }[] = []
  for (let tries = 0; out.length < count && tries < count * 60; tries++) {
    const a = rand() * Math.PI * 2
    const d = Math.sqrt(rand() * (maxR ** 2 - minR ** 2) + minR ** 2)
    const x = Math.cos(a) * d
    const z = Math.sin(a) * d
    const s = rand()
    const r = rand() * Math.PI * 2
    if (ZONE_ORDER.some((id) => Math.hypot(x - ZONES[id].pos[0], z - ZONES[id].pos[1]) < 10.5)) continue
    if (z > 18 && Math.abs(x) < 17) continue // keep the opening shot clear
    if (pathSamples.some((p) => Math.hypot(x - p.x, z - p.z) < 3.4)) continue
    if (out.some((o) => Math.hypot(x - o.x, z - o.z) < 1.9)) continue
    out.push({ x, z, s, r })
  }
  return out
}
