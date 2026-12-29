import { Color, MathUtils } from 'three'
import { create } from 'zustand'

/**
 * The island follows the visitor's local clock, with sunrise at 6:00 and sunset at 18:00.
 * Add ?time=14 or ?time=18:20 to the URL to hold a given time, e.g. for recording.
 */
interface Look {
  zenith: string
  mid: string
  horizon: string
  floor: string
  grid: string
  key: string
  keyPower: number
  ambient: string
  ground: string
  ambientPower: number
  /** 1 = lamps and stars fully on, 0 = off. */
  night: number
}

const NIGHT: Look = {
  zenith: '#0c132c', mid: '#1d2951', horizon: '#3b477c', floor: '#1a2344', grid: '#7f9cff',
  key: '#b9c8ff', keyPower: 1.5, ambient: '#8ea6ff', ground: '#2a2350', ambientPower: 1.1, night: 1,
}
const DAWN: Look = {
  zenith: '#34498f', mid: '#9a74a6', horizon: '#ffb894', floor: '#3a4675', grid: '#ffd2b8',
  key: '#ffc9a0', keyPower: 2, ambient: '#c9b8e8', ground: '#4a3d66', ambientPower: 1.4, night: 0.55,
}
const DAY: Look = {
  zenith: '#1c66c4', mid: '#3f90dd', horizon: '#a8daf5', floor: '#5a7fa8', grid: '#e2f3ff',
  key: '#fff1d6', keyPower: 2.8, ambient: '#d8ecff', ground: '#6f86a8', ambientPower: 1.9, night: 0,
}
const DUSK: Look = {
  zenith: '#2b2b6e', mid: '#a04f88', horizon: '#ff935e', floor: '#3b3c6c', grid: '#ffb99c',
  key: '#ffab78', keyPower: 2, ambient: '#c2a0dc', ground: '#4a3560', ambientPower: 1.3, night: 0.7,
}

const KEYS: [number, Look][] = [
  [0, NIGHT], [5, NIGHT], [6.4, DAWN], [8, DAY], [16.5, DAY], [18, DUSK], [19.5, NIGHT], [24, NIGHT],
]

export function lookAtHour(hour: number): Look {
  let i = 0
  while (i < KEYS.length - 2 && hour >= KEYS[i + 1][0]) i++
  const [t0, a] = KEYS[i]
  const [t1, b] = KEYS[i + 1]
  const u = MathUtils.smoothstep(hour, t0, t1)
  const mix = (x: string, y: string) => `#${new Color(x).lerp(new Color(y), u).getHexString()}`
  const num = (x: number, y: number) => MathUtils.lerp(x, y, u)
  return {
    zenith: mix(a.zenith, b.zenith),
    mid: mix(a.mid, b.mid),
    horizon: mix(a.horizon, b.horizon),
    floor: mix(a.floor, b.floor),
    grid: mix(a.grid, b.grid),
    key: mix(a.key, b.key),
    keyPower: num(a.keyPower, b.keyPower),
    ambient: mix(a.ambient, b.ambient),
    ground: mix(a.ground, b.ground),
    ambientPower: num(a.ambientPower, b.ambientPower),
    night: num(a.night, b.night),
  }
}

/** Both bodies cross the sky to the left of the name, where the opening shot can see them. */
export function skyArc(hour: number, rise: number): [number, number, number] {
  const a = (((hour - rise + 24) % 24) / 12) * Math.PI
  return [-62 - Math.cos(a) * 26, 3 + Math.sin(a) * 52, -120]
}

function forcedHour() {
  const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(new URLSearchParams(location.search).get('time') ?? '')
  return m ? (Number(m[1]) + Number(m[2] ?? 0) / 60) % 24 : null
}
const forced = forcedHour()
function clockHour() {
  const d = new Date()
  return d.getHours() + d.getMinutes() / 60
}

export const useDay = create<{ hour: number; look: Look; setHour: (hour: number) => void }>((set) => {
  const at = (hour: number) => ({ hour, look: lookAtHour(hour) })
  return { ...at(forced ?? clockHour()), setHour: (hour) => set(at(hour)) }
})

if (forced === null) setInterval(() => useDay.getState().setHour(clockHour()), 60_000)
