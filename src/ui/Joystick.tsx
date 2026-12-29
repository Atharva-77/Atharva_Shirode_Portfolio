import { useEffect, useRef, type PointerEvent } from 'react'
import { stick } from '../input'

const R = 42

/** Touch control; hidden on devices with a mouse. */
export function Joystick() {
  const knob = useRef<HTMLDivElement>(null!)
  const id = useRef<number | null>(null)

  const set = (x: number, y: number) => {
    stick.x = x / R
    stick.y = -y / R
    knob.current.style.transform = `translate(${x}px, ${y}px)`
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (id.current !== e.pointerId) return
    const b = e.currentTarget.getBoundingClientRect()
    let x = e.clientX - b.left - b.width / 2
    let y = e.clientY - b.top - b.height / 2
    const d = Math.hypot(x, y)
    if (d > R) {
      x *= R / d
      y *= R / d
    }
    set(x, y)
  }
  const end = () => {
    id.current = null
    set(0, 0)
  }
  useEffect(
    () => () => {
      stick.x = stick.y = stick.lift = 0
    },
    [],
  )
  return (
    <div
      aria-hidden
      className="glass absolute bottom-5 left-5 hidden size-28 touch-none place-items-center rounded-full pointer-coarse:grid"
      onPointerDown={(e) => {
        id.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div ref={knob} className="size-12 rounded-full border border-paper/40 bg-mint/50" />
    </div>
  )
}

/** Climb and descend buttons for touch devices. */
export function LiftButtons() {
  const hold = (dir: number) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      stick.lift = dir
    },
    onPointerUp: () => (stick.lift = 0),
    onPointerCancel: () => (stick.lift = 0),
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  })
  const style = 'glass grid size-14 touch-none place-items-center rounded-full select-none active:bg-mint/40'
  return (
    <div className="absolute right-5 bottom-5 hidden gap-3 pointer-coarse:flex">
      {([['Descend', -1, 'M5 9l7 7 7-7'], ['Climb', 1, 'M5 15l7-7 7 7']] as const).map(([label, dir, d]) => (
        <button key={label} aria-label={label} className={style} {...hold(dir)}>
          <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-paper stroke-[2.5]" aria-hidden>
            <path d={d} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ))}
    </div>
  )
}
