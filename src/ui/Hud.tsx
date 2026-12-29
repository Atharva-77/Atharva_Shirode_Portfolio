import { useEffect, useState, type ReactNode } from 'react'
import { jobs, openLink, profile, projects, resumeUrl } from '../data/profile'
import { launchFireworks, shootOnce, startShooting, stopShooting } from '../fx'
import { useStore } from '../store'
import { ZONES, ZONE_ORDER } from '../world/layout'
import { TOUR_SECONDS } from '../world/tour'
import { Joystick, LiftButtons } from './Joystick'

const chip =
  'rounded-lg border border-haze/20 bg-white/5 px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors hover:border-haze/50 hover:bg-white/12'
const primary = 'rounded-lg bg-amber px-4 py-2 text-sm font-semibold whitespace-nowrap text-night transition-colors hover:bg-[#ffc685]'
const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-grid h-6 min-w-6 place-items-center rounded border border-haze/35 bg-white/8 px-1.5 font-mono text-xs text-paper">{children}</kbd>
)

export function Hud() {
  const mode = useStore((s) => s.mode)
  if (mode === 'tour') return <TourOverlay />
  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 *:pointer-events-auto"
      // After a mouse click, hand the keyboard back to the drone so Space climbs.
      onClick={(e) => e.detail > 0 && (document.activeElement as HTMLElement | null)?.blur()}
    >
      <TopRight />
      <Hints />
      <ZoneBar />
      <DetailCard />
      <Joystick />
      <LiftButtons />
      <ShootButton />
    </div>
  )
}

/* ---------- quick jump and tour ---------- */

const fxButton =
  'glass flex items-center justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-sm font-semibold select-none transition-colors hover:bg-white/15 active:bg-white/25'

function TopRight() {
  const zone = useStore((s) => s.zone)
  const focus = useStore((s) => s.focus)
  const startTour = useStore((s) => s.startTour)
  const item = useStore((s) => s.item)
  const [open, setOpen] = useState(false)
  return (
    <div className="absolute top-4 right-4 flex w-56 flex-col gap-2 max-md:top-3 max-md:right-3 max-md:w-52">
      <button
        className="glass rounded-xl px-4 py-2.5 text-left text-sm font-semibold md:hidden"
        aria-expanded={open}
        aria-controls="quick-jump"
        onClick={() => setOpen(!open)}
      >
        Quick Jump <span className="float-right text-haze">{open ? '−' : '+'}</span>
      </button>
      <nav id="quick-jump" aria-label="Quick Jump" className={`glass rounded-xl p-2 ${open ? '' : 'max-md:hidden'}`}>
        <p className="px-2.5 pt-1 pb-1.5 text-sm text-haze max-md:hidden">Quick Jump</p>
        <ul>
          {ZONE_ORDER.map((id) => {
            const z = ZONES[id]
            const here = zone === id
            return (
              <li key={id}>
                <button
                  onClick={() => {
                    focus(id)
                    setOpen(false)
                  }}
                  aria-current={here ? 'location' : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/10 ${here ? 'bg-white/10' : ''}`}
                >
                  <span
                    className="size-2.5 shrink-0 rotate-45 rounded-[2px]"
                    style={{ background: z.color, boxShadow: here ? `0 0 12px ${z.color}` : undefined, opacity: here ? 1 : 0.65 }}
                  />
                  <span className="leading-tight">
                    <span className="block text-[15px] font-semibold">{z.label}</span>
                    <span className="block text-[13px] text-haze">{z.hint}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
      <button onClick={startTour} className="glass flex items-center gap-3 rounded-xl px-4 py-2.5 text-left text-[15px] font-semibold transition-colors hover:bg-white/15">
        <svg viewBox="0 0 12 12" className="size-3 fill-amber" aria-hidden>
          <path d="M2 1l9 5-9 5z" />
        </svg>
        Cinematic Tour
        <span className="ml-auto text-[13px] font-medium text-haze">{TOUR_SECONDS}s</span>
      </button>
      {/* Makes way for the detail card on short screens; F and G still work. */}
      <div className={`grid ${item !== null ? '[@media(max-height:820px)]:hidden max-md:hidden' : ''}`}>
        <button onClick={launchFireworks} title="Fireworks (F)" className={fxButton}>
          <svg viewBox="0 0 16 16" className="size-4 shrink-0 stroke-mint" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M8 1v3M8 12v3M1 8h3M12 8h3M3 3l2 2M11 11l2 2M13 3l-2 2M5 11l-2 2" />
          </svg>
          Fireworks
        </button>
      </div>
    </div>
  )
}

function Hints() {
  const hasDriven = useStore((s) => s.hasDriven)
  const item = useStore((s) => s.item)
  if (hasDriven || item !== null) return null
  return (
    <div className="glass absolute top-4 left-4 grid grid-cols-[auto_auto] items-center gap-x-3 gap-y-2 rounded-xl px-4 py-3 text-sm text-haze pointer-coarse:hidden max-md:hidden">
      <span className="flex gap-1">
        <Key>W</Key>
        <Key>A</Key>
        <Key>S</Key>
        <Key>D</Key>
      </span>
      fly the drone
      <span className="flex gap-1">
        <Key>Space</Key>
        <Key>C</Key>
      </span>
      up and down
      <span>
        <Key>G</Key>
      </span>
      hold to shoot
      <span className="text-paper">Drag / scroll</span>
      look around, zoom
    </div>
  )
}

/** Always on screen: beside the joystick on touch devices, bottom left otherwise. */
function ShootButton() {
  const item = useStore((s) => s.item)
  return (
    <button
      aria-label="Shoot"
      title="Hold to shoot (G)"
      className={`glass absolute bottom-5 left-5 flex touch-none items-center justify-center gap-3 rounded-2xl border-coral/70 px-6 py-4 text-lg font-semibold select-none transition-colors hover:bg-coral/25 active:bg-coral/60 max-lg:bottom-36 pointer-coarse:inset-x-0 pointer-coarse:bottom-5 pointer-coarse:mx-auto pointer-coarse:size-16 pointer-coarse:rounded-full pointer-coarse:p-0 ${item !== null ? 'max-md:pointer-fine:hidden' : ''}`}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        startShooting()
      }}
      onPointerUp={stopShooting}
      onPointerCancel={stopShooting}
      onContextMenu={(e) => e.preventDefault()}
      // Keyboard activation has no pointer, so fire one shot.
      onClick={(e) => e.detail === 0 && shootOnce()}
    >
      <svg viewBox="0 0 16 16" className="size-6 shrink-0 fill-coral pointer-coarse:size-7" aria-hidden>
        <path d="M7 5h4.500a3.500 3 0 0 1 0 6H7zM1 5.200h4v1.600H1zM2.500 9.200H5v1.600H2.500z" />
      </svg>
      <span className="pointer-coarse:hidden">Shoot</span>
      <span className="pointer-coarse:hidden">
        <Key>G</Key>
      </span>
    </button>
  )
}

/* ---------- what you can do here ---------- */

function ZoneBar() {
  const { zone, item, focus, setResumeOpen } = useStore()
  if (!zone || item !== null) return null
  return (
    <section
      key={zone}
      aria-label={ZONES[zone].label}
      className="glass animate-rise absolute inset-x-0 bottom-5 mx-auto w-fit max-w-[calc(100vw-1.5rem)] rounded-xl p-3 pointer-coarse:bottom-36"
    >
      {zone === 'hub' && <p className="mb-2.5 px-1 text-[15px] text-pretty text-haze">{profile.tagline}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {zone === 'hub' && (
          <>
            <button className={primary} onClick={() => focus('arcade')}>
              See projects
            </button>
            <button className={chip} onClick={() => openLink('github')}>GitHub</button>
            <button className={chip} onClick={() => openLink('linkedin')}>LinkedIn</button>
            <button className={chip} onClick={() => openLink('email')}>Email</button>
          </>
        )}
        {zone === 'terminal' && (
          <>
            <button className={primary} onClick={() => setResumeOpen(true)}>
              Open resume <span className="ml-1 opacity-70 pointer-coarse:hidden">(E)</span>
            </button>
            <a className={chip} href={resumeUrl} download={profile.resume.downloadName}>
              Download PDF
            </a>
          </>
        )}
        {(zone === 'arcade' || zone === 'tower') &&
          (zone === 'arcade' ? projects.map((p) => p.name) : jobs.map((j) => j.company)).map((name, i) => (
            <button key={name} className={chip} onClick={() => focus(zone, i)}>
              <span className="mr-2 font-mono text-xs text-haze pointer-coarse:hidden">{i + 1}</span>
              {name}
            </button>
          ))}
      </div>
    </section>
  )
}

/* ---------- project and job details ---------- */

function DetailCard() {
  const { zone, item, focus, setItem } = useStore()
  if (item === null || (zone !== 'arcade' && zone !== 'tower')) return null
  const list = zone === 'arcade' ? projects : jobs
  const project = zone === 'arcade' ? projects[item] : undefined
  const job = zone === 'tower' ? jobs[item] : undefined
  const tech = (project ?? job)?.tech
  if (!tech) return null
  const step = (d: number) => focus(zone, (item + d + list.length) % list.length)
  const accent = ZONES[zone].color

  return (
    <article
      key={`${zone}${item}`}
      aria-live="polite"
      className="glass animate-rise absolute right-4 bottom-5 w-[400px] overflow-y-auto rounded-2xl p-5 max-md:inset-x-3 max-md:w-auto max-md:max-h-[46dvh] md:max-h-[calc(100dvh-26.5rem)] [@media(max-height:820px)]:md:max-h-[max(16rem,calc(100dvh-23rem))] pointer-coarse:bottom-36"
    >
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl leading-tight font-semibold text-balance">{project?.name ?? job?.company}</h2>
          <p className="mt-1 text-[15px]" style={{ color: accent }}>
            {project ? project.highlight : job?.role}
          </p>
          {job && <p className="mt-0.5 font-mono text-[13px] text-haze">{job.period}</p>}
        </div>
        <button aria-label="Close details" onClick={() => setItem(null)} className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-lg text-xl text-haze hover:bg-white/10">
          ×
        </button>
      </header>

      {project && <p className="mt-3 text-[15px] leading-relaxed text-pretty">{project.summary}</p>}
      {job && (
        <ul className="mt-3 list-disc space-y-2 pl-4 text-[15px] leading-normal marker:text-haze">
          {job.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}

      <ul aria-label="Tech stack" className="mt-4 flex flex-wrap gap-1.5">
        {tech.map((t) => (
          <li key={t} className="rounded-md bg-white/9 px-2 py-1 font-mono text-xs text-haze">
            {t}
          </li>
        ))}
      </ul>

      <footer className="mt-4 flex flex-wrap items-center gap-2">
        {project?.live && (
          <a className={primary} href={project.live} target="_blank" rel="noreferrer">
            Live site
          </a>
        )}
        {project && (
          <a className={project.live ? chip : primary} href={project.repo} target="_blank" rel="noreferrer">
            Repository
          </a>
        )}
        {project?.paper && (
          <a className={chip} href={project.paper} target="_blank" rel="noreferrer">
            Paper
          </a>
        )}
        <span className="ml-auto flex gap-1">
          <button aria-label="Previous" onClick={() => step(-1)} className={`${chip} px-3`}>←</button>
          <button aria-label="Next" onClick={() => step(1)} className={`${chip} px-3`}>→</button>
        </span>
      </footer>
    </article>
  )
}

/* ---------- tour ---------- */

function TourOverlay() {
  const zone = useStore((s) => s.zone)
  const run = useStore((s) => s.run)
  const endTour = useStore((s) => s.endTour)
  const [showExit, setShowExit] = useState(true)

  // The exit button hides while the mouse is still, to keep recordings clean.
  useEffect(() => {
    let id = window.setTimeout(() => setShowExit(false), 1500)
    const wake = () => {
      setShowExit(true)
      clearTimeout(id)
      id = window.setTimeout(() => setShowExit(false), 1500)
    }
    window.addEventListener('pointermove', wake)
    window.addEventListener('pointerdown', wake)
    return () => {
      clearTimeout(id)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
    }
  }, [])

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      <div key={run} className="animate-fade-from-black absolute inset-0 bg-night" />
      {zone && (
        <p key={zone} className="animate-rise absolute bottom-[9%] left-[6%] text-4xl font-semibold [text-shadow:0_2px_24px_rgb(3_6_18/0.9)] max-md:text-2xl">
          <span className="mb-3 block h-1 w-14 rounded-full" style={{ background: ZONES[zone].color }} />
          {ZONES[zone].label}
        </p>
      )}
      <button
        onClick={endTour}
        className={`glass pointer-events-auto absolute top-4 right-4 flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-[15px] font-semibold transition-opacity duration-300 focus-visible:opacity-100 ${showExit ? '' : 'opacity-0'}`}
      >
        Exit tour <Key>Esc</Key>
      </button>
    </div>
  )
}
