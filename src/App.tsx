import { Suspense, lazy, useEffect, useState } from 'react'
import { profile } from './data/profile'
import { useKeyboard } from './input'
import { useStore } from './store'
import { Hud } from './ui/Hud'
import { ResumeModal } from './ui/ResumeModal'

const World = lazy(() => import('./world/World'))

function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}
const webgl = hasWebGL()

export default function App() {
  const [ready, setReady] = useState(false)
  useKeyboard()

  // Add ?tour to the URL to start recording straight away.
  useEffect(() => {
    if (ready && new URLSearchParams(location.search).has('tour')) useStore.getState().startTour()
  }, [ready])

  if (!webgl) return <NoWebGL />
  return (
    <main className="fixed inset-0">
      <h1 className="sr-only">
        {profile.name}, {profile.role}
      </h1>
      <Suspense fallback={null}>
        <World onReady={() => setReady(true)} />
      </Suspense>
      {ready && <Hud />}
      <ResumeModal />
      <div
        className={`pointer-events-none fixed inset-0 z-50 grid place-items-center bg-night transition-opacity duration-700 ${ready ? 'opacity-0' : ''}`}
        aria-hidden={ready}
      >
        <p className="text-lg text-haze">{ready ? '' : 'Lighting the streetlamps…'}</p>
      </div>
    </main>
  )
}

function NoWebGL() {
  const setOpen = useStore((s) => s.setResumeOpen)
  return (
    <main className="grid min-h-full place-items-center p-6 text-center">
      <div>
        <h1 className="text-4xl font-semibold">{profile.name}</h1>
        <p className="mt-2 text-mint">{profile.role}</p>
        <p className="mx-auto mt-4 max-w-md text-haze">This browser can’t show the 3D island because WebGL is turned off. The resume is still here.</p>
        <button onClick={() => setOpen(true)} className="mt-6 rounded-lg bg-amber px-5 py-2.5 font-semibold text-night">
          Open resume
        </button>
      </div>
      <ResumeModal />
    </main>
  )
}
