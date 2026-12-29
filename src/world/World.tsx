import { PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Suspense, useRef, useState } from 'react'
import { Arcade } from './Arcade'
import { CameraRig } from './CameraRig'
import { Drone } from './Drone'
import { Effects } from './Effects'
import { Hub } from './Hub'
import { Island } from './Island'
import { COLORS } from './layout'
import { Sky, SkyLight } from './Sky'
import { Terminal } from './Terminal'
import { Tower } from './Tower'

export default function World({ onReady }: { onReady: () => void }) {
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, 1.75))
  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      camera={{ position: [0, 4.6, 32], fov: 50, near: 0.3, far: 420 }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      aria-hidden
    >
      {/* Drop resolution on slower machines instead of dropping frames. */}
      <PerformanceMonitor onDecline={() => setDpr(1)} flipflops={1} />
      <color attach="background" args={[COLORS.night]} />
      <SkyLight />

      <CameraRig />
      <Suspense fallback={null}>
        <Sky />
        <Island />
        <Hub />
        <Tower />
        <Arcade />
        <Terminal />
        <Drone />
        <Effects />
        <Ready onReady={onReady} />
      </Suspense>

      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.85} luminanceSmoothing={0.25} radius={0.62} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.28} darkness={0.55} />
      </EffectComposer>
    </Canvas>
  )
}

/** Lifts the loading screen once the assets are in and a few frames have drawn. */
function Ready({ onReady }: { onReady: () => void }) {
  const frames = useRef(0)
  useFrame(() => {
    if (++frames.current === 4) onReady()
  })
  return null
}
