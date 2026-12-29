import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { profile, resumeUrl } from '../data/profile'
import { useStore } from '../store'

const TABS = ['experience', 'projects', 'skills', 'education', 'contact'] as const
type Tab = (typeof TABS)[number]

/** A retro terminal. Click a command, or type it. */
export function ResumeModal() {
  const open = useStore((s) => s.resumeOpen)
  const setOpen = useStore((s) => s.setResumeOpen)
  const dialog = useRef<HTMLDialogElement>(null!)
  const output = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<Tab>('experience')
  const [text, setText] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    const d = dialog.current
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const show = (t: Tab) => {
    setTab(t)
    setNote('')
    output.current?.scrollTo({ top: 0 })
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const cmd = text.trim().toLowerCase()
    setText('')
    if (!cmd) return
    const match = TABS.find((t) => t === cmd)
    if (match) show(match)
    else if (cmd === 'download') document.getElementById('resume-download')?.click()
    else if (cmd === 'exit') setOpen(false)
    else setNote(`${cmd === 'help' ? 'Commands' : `Unknown command “${cmd}”. Try`}: ${TABS.join(', ')}, download, exit`)
  }

  return (
    <dialog
      ref={dialog}
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === dialog.current && setOpen(false)}
      aria-labelledby="resume-title"
      className="m-auto w-[min(860px,calc(100vw-1.5rem))] rounded-2xl border border-phosphor/35 bg-[#07130f] p-0 text-[#d5f5da] shadow-[0_0_80px_rgb(141_255_154/0.16)] backdrop:bg-night/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex h-[min(680px,calc(100dvh-1.5rem))] flex-col">
        <header className="flex flex-wrap items-center gap-3 border-b border-phosphor/20 px-5 py-4 max-md:px-4">
          <div className="mr-auto">
            <h2 id="resume-title" className="text-xl font-semibold text-phosphor">{profile.name}</h2>
            <p className="text-sm">{profile.role}</p>
          </div>
          <a
            id="resume-download"
            href={resumeUrl}
            download={profile.resume.downloadName}
            className="rounded-lg bg-phosphor px-4 py-2 text-sm font-semibold text-[#07130f] transition-colors hover:bg-[#b6ffbf]"
          >
            Download PDF
          </a>
          <button onClick={() => setOpen(false)} aria-label="Close resume" className="grid size-9 place-items-center rounded-lg text-xl hover:bg-phosphor/15">
            ×
          </button>
        </header>

        <nav aria-label="Resume sections" className="flex gap-1 overflow-x-auto border-b border-phosphor/20 px-4 py-2 font-mono text-sm max-md:px-2">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => show(t)}
              aria-current={tab === t ? 'true' : undefined}
              className={`rounded-md px-3 py-1.5 transition-colors ${tab === t ? 'bg-phosphor/20 text-phosphor' : 'hover:bg-phosphor/10'}`}
            >
              {t}
            </button>
          ))}
        </nav>

        <div ref={output} tabIndex={0} className="flex-1 overflow-y-auto px-5 py-5 font-mono text-sm leading-relaxed max-md:px-4" aria-live="polite">
          <Section tab={tab} />
        </div>

        <form onSubmit={submit} className="border-t border-phosphor/20 px-5 py-3 font-mono text-sm max-md:px-4">
          {note && <p className="mb-2 text-amber" role="status">{note}</p>}
          <label className="flex items-center gap-2">
            <span className="text-amber" aria-hidden>{'>'}</span>
            <span className="sr-only">Type a command</span>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="type a section name, or help"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="w-full bg-transparent text-base caret-phosphor outline-none placeholder:text-[#7fa88a] md:text-sm"
            />
          </label>
        </form>
      </div>
    </dialog>
  )
}

function Entry({ title, sub, period, children }: { title: string; sub?: ReactNode; period?: string; children?: ReactNode }) {
  return (
    <section className="mb-7 last:mb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-base font-medium text-phosphor">{title}</h3>
        {period && <p className="text-amber">{period}</p>}
      </div>
      {sub && <p>{sub}</p>}
      {children}
    </section>
  )
}

const link = 'text-phosphor underline underline-offset-4 hover:text-paper'

function Section({ tab }: { tab: Tab }) {
  switch (tab) {
    case 'experience':
      return profile.experience.map((j) => (
        <Entry key={j.company} title={j.company} sub={j.role} period={j.period}>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 marker:text-phosphor/60">
            {j.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </Entry>
      ))
    case 'projects':
      return profile.projects.map((p) => (
        <Entry key={p.name} title={p.name} sub={p.tech.join(', ')}>
          <p className="mt-2">{p.summary}</p>
          <p className="mt-2 flex gap-5">
            {p.live && <a className={link} href={p.live} target="_blank" rel="noreferrer">live site</a>}
            <a className={link} href={p.repo} target="_blank" rel="noreferrer">repository</a>
            {p.paper && <a className={link} href={p.paper} target="_blank" rel="noreferrer">paper</a>}
          </p>
        </Entry>
      ))
    case 'skills':
      return Object.entries(profile.skills).map(([group, list]) => (
        <Entry key={group} title={group} sub={list.join(', ')} />
      ))
    case 'education':
      return profile.education.map((s) => (
        <Entry key={s.school} title={s.school} sub={[s.degree, s.detail].filter(Boolean).join(', ')} period={s.period} />
      ))
    case 'contact':
      return (
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 break-all">
          <dt className="text-amber">email</dt>
          <dd><a className={link} href={`mailto:${profile.links.email}`}>{profile.links.email}</a></dd>
          <dt className="text-amber">github</dt>
          <dd><a className={link} href={profile.links.github} target="_blank" rel="noreferrer">{profile.links.github}</a></dd>
          <dt className="text-amber">linkedin</dt>
          <dd><a className={link} href={profile.links.linkedin} target="_blank" rel="noreferrer">{profile.links.linkedin}</a></dd>
          {profile.links.website && (
            <>
              <dt className="text-amber">website</dt>
              <dd><a className={link} href={profile.links.website} target="_blank" rel="noreferrer">{profile.links.website}</a></dd>
            </>
          )}
        </dl>
      )
  }
}
