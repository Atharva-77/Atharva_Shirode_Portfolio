import { create } from 'zustand'
import type { ZoneId } from './world/layout'

/**
 * drive: the visitor steers, the camera follows.
 * focus: the camera glides to a zone or item and stays until the visitor drives.
 * tour:  the scripted flythrough.
 */
export type Mode = 'drive' | 'focus' | 'tour'

interface State {
  mode: Mode
  /** Zone the visitor is in (null when between zones). */
  zone: ZoneId | null
  /** Selected project or job, depending on the zone. */
  item: number | null
  resumeOpen: boolean
  hasDriven: boolean
  /** Bumped on every focus/tour request, so repeating one restarts it. */
  run: number
  focus: (zone: ZoneId, item?: number | null) => void
  drive: () => void
  enterZone: (zone: ZoneId | null) => void
  setItem: (item: number | null) => void
  startTour: () => void
  endTour: () => void
  setTourZone: (zone: ZoneId | null) => void
  setResumeOpen: (open: boolean) => void
}

export const useStore = create<State>((set) => ({
  mode: 'focus',
  zone: 'hub',
  item: null,
  resumeOpen: false,
  hasDriven: false,
  run: 0,
  focus: (zone, item = null) => set((s) => ({ mode: 'focus', zone, item, run: s.run + 1 })),
  drive: () => set({ mode: 'drive', item: null, hasDriven: true }),
  enterZone: (zone) => set({ zone, item: null }),
  setItem: (item) => set({ item }),
  startTour: () => set((s) => ({ mode: 'tour', zone: null, item: null, resumeOpen: false, run: s.run + 1 })),
  endTour: () => set((s) => ({ mode: 'focus', zone: 'hub', item: null, run: s.run + 1 })),
  setTourZone: (zone) => set({ zone }),
  setResumeOpen: (resumeOpen) => set({ resumeOpen }),
}))
