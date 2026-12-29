import { Center, Float, Text, Text3D } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { ExtrudeGeometry, MathUtils, type Group } from 'three'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import heroFont from '../data/hero-font.json'
import { openLink, profile } from '../data/profile'
import { useDay } from './daylight'
import { COLORS, ZONES } from './layout'
import { FONT_DISPLAY, useClickable } from './shared'

const ICONS = {
  github:
    'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  linkedin:
    'M2 9H6V21H2Z M4 2A2 2 0 1 1 4 6A2 2 0 1 1 4 2Z M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z',
  email: 'M1 7.2L12 14.4L23 7.2V20H1Z M1 4H23V4.9L12 12L1 4.9Z',
}
type IconName = keyof typeof ICONS

function iconGeometry(d: string) {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`)
  const shapes = paths.flatMap((p) => SVGLoader.createShapes(p))
  const g = new ExtrudeGeometry(shapes, { depth: 4, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.4, bevelSegments: 1, curveSegments: 8 })
  g.center()
  g.rotateX(Math.PI) // SVG y points down
  g.scale(0.058, 0.058, 0.058)
  return g
}

function Badge({ name, label, x }: { name: IconName; label: string; x: number }) {
  const geometry = useMemo(() => iconGeometry(ICONS[name]), [name])
  const { hovered, handlers } = useClickable(() => openLink(name))
  const spin = useRef<Group>(null!)
  useFrame(({ clock }, dt) => {
    const g = spin.current
    // Sway rather than spin, so the logo always reads.
    g.rotation.y = MathUtils.damp(g.rotation.y, hovered ? 0 : Math.sin(clock.elapsedTime * 0.9 + x) * 0.4, 6, dt)
    g.scale.setScalar(MathUtils.damp(g.scale.x, hovered ? 1.22 : 1, 9, dt))
    g.position.y = 1.62 + Math.sin(clock.elapsedTime * 1.4 + x) * 0.07
  })
  return (
    <group position={[x, 0, 0]} {...handlers}>
      <mesh position={[0, 0.25, 0]} rotation={[0, Math.PI / 6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.86, 1.05, 0.5, 6]} />
        <meshStandardMaterial color={COLORS.stone} flatShading />
      </mesh>
      <mesh position={[0, 0.51, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.6, 0.7, 6]} />
        <meshBasicMaterial color={hovered ? [2.8, 1.4, 0.4] : [1.7, 0.85, 0.24]} toneMapped={false} />
      </mesh>
      <group ref={spin} position={[0, 1.62, 0]}>
        <mesh geometry={geometry} castShadow>
          <meshStandardMaterial
            color={COLORS.paper}
            emissive={COLORS.amber}
            emissiveIntensity={hovered ? 0.75 : 0.22}
            roughness={0.4}
          />
        </mesh>
        {/* Generous invisible hit area */}
        <mesh visible={false}>
          <sphereGeometry args={[1, 8, 8]} />
        </mesh>
      </group>
      <Text font={FONT_DISPLAY} fontSize={0.3} position={[0, 0.25, 0.95]} rotation={[-0.32, 0, 0]} color={COLORS.paper} anchorX="center" anchorY="middle">
        {label}
      </Text>
    </group>
  )
}

export function Hub() {
  const day = useDay((s) => s.look.night < 0.5)
  const [first, ...rest] = profile.name.toUpperCase().split(' ')
  const lines = rest.length ? [first, rest.join(' ')] : [first]
  const longest = Math.max(...lines.map((l) => l.length))
  const size = Math.min(2.15, 15 / longest)
  const lineH = size * 1.12
  const base = 6.4

  return (
    <group position={[ZONES.hub.pos[0], 0, ZONES.hub.pos[1]]}>
      {/* Plaza */}
      <mesh position={[0, 0.03, 1]} rotation={[-Math.PI / 2, 0, Math.PI / 6]} receiveShadow>
        <circleGeometry args={[7, 6]} />
        <meshStandardMaterial color={COLORS.stoneDark} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.045, 1]} rotation={[-Math.PI / 2, 0, Math.PI / 6]}>
        <ringGeometry args={[6.75, 6.95, 6]} />
        <meshBasicMaterial color={[1.7, 0.85, 0.24]} toneMapped={false} />
      </mesh>

      <Float speed={1.4} rotationIntensity={0.06} floatIntensity={0.5} floatingRange={[-0.12, 0.12]}>
        <group position={[0, base, -4]}>
          {lines.map((line, i) => (
            <Center key={line} position={[0, (lines.length - 1 - i) * lineH + 1.4 + size / 2, 0]}>
              <Text3D
                font={heroFont as unknown as string}
                size={size}
                height={0.5}
                curveSegments={4}
                bevelEnabled
                bevelSize={0.035}
                bevelThickness={0.06}
                bevelSegments={1}
                letterSpacing={0.06}
                castShadow
              >
                {line}
                <meshStandardMaterial attach="material-0" color={COLORS.paper} emissive="#ffe3b8" emissiveIntensity={0.42} roughness={0.5} />
                <meshStandardMaterial attach="material-1" color={COLORS.amber} emissive={COLORS.amber} emissiveIntensity={0.55} roughness={0.5} />
              </Text3D>
            </Center>
          ))}
          <Text font={FONT_DISPLAY} fontSize={0.86} position={[0, 0.42, 0.3]} anchorX="center" anchorY="middle" letterSpacing={0.03}>
            {profile.role}
            <meshBasicMaterial color={day ? '#0c1c44' : [0.35, 1.5, 1.15]} toneMapped={false} />
          </Text>
        </group>
      </Float>

      <group position={[0, 0, 1.6]}>
        <Badge name="github" label="GitHub" x={-3.2} />
        <Badge name="linkedin" label="LinkedIn" x={0} />
        <Badge name="email" label="Email" x={3.2} />
      </group>
      <pointLight position={[0, 5, 5]} color="#ffd9a8" intensity={60} distance={17} decay={1.8} />
    </group>
  )
}
