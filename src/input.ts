import { useEffect } from 'react'
import { jobs, projects } from './data/profile'
import { launchFireworks, startShooting, stopShooting } from './fx'
import { useStore } from './store'

const KEYMAP: Record<string, 'up' | 'down' | 'left' | 'right' | 'rise' | 'sink'> = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'rise', KeyC: 'sink',
}
const held = new Set<string>()

/** Written by the on-screen joystick. */
export const stick = { x: 0, y: 0, lift: 0 }

export function readInput() {
  const on = (name: string) => [...held].some((code) => KEYMAP[code] === name)
  const throttle = Number(on('up')) - Number(on('down')) + stick.y
  const steer = Number(on('left')) - Number(on('right')) - stick.x
  const lift = Number(on('rise')) - Number(on('sink')) + stick.lift
  return {
    lift: Math.max(-1, Math.min(1, lift)),
    throttle: Math.max(-1, Math.min(1, throttle)),
    steer: Math.max(-1, Math.min(1, steer)),
  }
}

export function useKeyboard() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState()
      if (s.resumeOpen || e.ctrlKey || e.metaKey || e.altKey) return
      // Space still presses a button that was reached with the keyboard.
      if (e.code === 'Space' && (e.target as HTMLElement).closest?.('button, a, input')) return
      if (KEYMAP[e.code]) {
        if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
        held.add(e.code)
        return
      }
      if (e.repeat) return
      if (e.code === 'KeyF') launchFireworks()
      else if (e.code === 'KeyG') startShooting()
      else if (e.code === 'KeyT') {
        if (s.mode === 'tour') s.endTour()
        else s.startTour()
      } else if (e.code === 'Escape') {
        if (s.mode === 'tour') s.endTour()
        else if (s.item !== null) s.setItem(null)
      } else if (s.mode === 'tour') {
        return
      } else if (e.code === 'KeyE' && s.zone === 'terminal') {
        s.setResumeOpen(true)
      } else if (/^Digit[1-4]$/.test(e.code)) {
        const i = Number(e.code.slice(5)) - 1
        const list = s.zone === 'arcade' ? projects : s.zone === 'tower' ? jobs : []
        if (s.zone && i < list.length) s.focus(s.zone, i)
      }
    }
    const up = (e: KeyboardEvent) => {
      held.delete(e.code)
      if (e.code === 'KeyG') stopShooting()
    }
    const clear = () => {
      held.clear()
      stopShooting()
    }
    const unsub = useStore.subscribe((s, prev) => {
      if (s.resumeOpen && !prev.resumeOpen) clear()
      // The on-screen button disappears in the tour, so it cannot report its release.
      if (s.mode === 'tour' && prev.mode !== 'tour') stopShooting()
    })
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      unsub()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [])
}
