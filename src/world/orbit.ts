import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { MathUtils } from 'three'
import { useStore } from '../store'

/** How far the visitor has turned the view away from its default. */
export const orbit = {
  yaw: 0,
  pitch: 0,
  zoom: 1,
  dragging: false,
  /** Time of the last drag, in ms. */
  touched: 0,
}

export function resetOrbit() {
  orbit.yaw = orbit.pitch = 0
  orbit.zoom = 1
}

/** Drag to look around, scroll to zoom. */
export function useOrbitInput() {
  const el = useThree((s) => s.gl.domElement)
  useEffect(() => {
    let id: number | null = null
    let x = 0
    let y = 0
    el.style.touchAction = 'none'
    const down = (e: PointerEvent) => {
      if (id !== null || useStore.getState().mode === 'tour') return
      id = e.pointerId
      x = e.clientX
      y = e.clientY
    }
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      const dx = e.clientX - x
      const dy = e.clientY - y
      // Ignore tiny movements so clicks on objects stay clicks.
      if (!orbit.dragging && Math.hypot(dx, dy) < 6) return
      if (!orbit.dragging) document.body.style.cursor = 'grabbing'
      orbit.dragging = true
      orbit.touched = performance.now()
      x = e.clientX
      y = e.clientY
      orbit.yaw -= dx * 0.005
      orbit.pitch = MathUtils.clamp(orbit.pitch + dy * 0.004, -0.75, 0.95)
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      id = null
      if (orbit.dragging) document.body.style.cursor = ''
      orbit.dragging = false
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (useStore.getState().mode === 'tour') return
      const px = e.deltaMode ? e.deltaY * 30 : e.deltaY
      orbit.zoom = MathUtils.clamp(orbit.zoom * Math.exp(px * 0.001), 0.6, 1.9)
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [el])
}
