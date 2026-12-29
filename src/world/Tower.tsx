import { Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, MathUtils, type Group, type ShaderMaterial } from 'three'
import { jobs } from '../data/profile'
import { useStore } from '../store'
import { COLORS, TOWER_CARDS, TOWER_HEIGHT, ZONES } from './layout'
import { FONT_DISPLAY, FONT_MONO, Sign, useClickable } from './shared'

const W = 5
const H = 2.2

const holoVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const holoFragment = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uActive;
  void main() {
    vec2 p = vUv * vec2(${W.toFixed(1)}, ${H.toFixed(1)});
    vec2 e = min(p, vec2(${W.toFixed(1)}, ${H.toFixed(1)}) - p);
    float border = 1.0 - smoothstep(0.03, 0.055, min(e.x, e.y));
    float scan = 0.5 + 0.5 * sin(p.y * 42.0 - uTime * 2.5);
    float sweep = smoothstep(0.92, 1.0, 1.0 - abs(fract(vUv.y + uTime * 0.12) - 0.5) * 2.0);
    vec3 base = mix(vec3(0.012, 0.045, 0.075), uColor * 0.17, uActive * 0.7);
    vec3 col = base + uColor * (scan * 0.018 + sweep * 0.06 + border * (0.75 + uActive * 0.9));
    gl_FragColor = vec4(col, max(0.84, border));
    #include <colorspace_fragment>
  }`

function JobCard({ index }: { index: number }) {
  const job = jobs[index]
  const [x, y, z] = TOWER_CARDS[index]
  const active = useStore((s) => s.zone === 'tower' && s.item === index)
  const { hovered, handlers } = useClickable(() => useStore.getState().focus('tower', index))
  const group = useRef<Group>(null!)
  const mat = useRef<ShaderMaterial>(null!)
  const uniforms = useMemo(
    () => ({ uColor: { value: new Color(COLORS.mint) }, uTime: { value: 0 }, uActive: { value: 0 } }),
    [],
  )
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const u = mat.current.uniforms
    u.uTime.value = t
    u.uActive.value = MathUtils.damp(u.uActive.value, active ? 1 : hovered ? 0.6 : 0, 8, dt)
    const g = group.current
    g.position.y = y + Math.sin(t * 0.9 + index * 1.7) * 0.09
    g.rotation.y = MathUtils.damp(g.rotation.y, active ? 0 : (x < 0 ? 0.14 : -0.14), 5, dt)
    g.scale.setScalar(MathUtils.damp(g.scale.x, active || hovered ? 1.05 : 1, 8, dt))
  })
  const left = -W / 2 + 0.3
  return (
    <>
      {/* Bracket from the column to the card */}
      <mesh position={[x * 0.25, y, 0.82]} rotation={[0, Math.atan2(-0.8, x * 0.5), 0]}>
        <boxGeometry args={[Math.hypot(x * 0.5, 0.8), 0.07, 0.07]} />
        <meshBasicMaterial color={[0.15, 1.2, 0.9]} toneMapped={false} />
      </mesh>
      <group ref={group} position={[x, y, z]} {...handlers}>
        <mesh>
          <planeGeometry args={[W, H]} />
          <shaderMaterial ref={mat} vertexShader={holoVertex} fragmentShader={holoFragment} uniforms={uniforms} transparent side={2} />
        </mesh>
        <Text font={FONT_MONO} fontSize={0.21} position={[left, 0.74, 0.03]} anchorX="left" anchorY="middle" color={COLORS.amber}>
          {job.period}
        </Text>
        <Text font={FONT_DISPLAY} fontSize={Math.min(0.38, 7.9 / job.company.length)} position={[left, 0.26, 0.03]} anchorX="left" anchorY="middle" color={COLORS.paper}>
          {job.company}
        </Text>
        <Text font={FONT_DISPLAY} fontSize={0.25} position={[left, -0.27, 0.03]} anchorX="left" anchorY="middle" color={COLORS.mint}>
          {job.role}
        </Text>
        <Text font={FONT_MONO} fontSize={0.17} position={[left, -0.72, 0.03]} anchorX="left" anchorY="middle" color="#b9c6ea">
          {job.tech.slice(0, 3).join('  /  ')}
        </Text>
      </group>
    </>
  )
}

export function Tower() {
  const { pos, facing } = ZONES.tower
  const crown = useRef<Group>(null!)
  useFrame(({ clock }) => {
    crown.current.rotation.y = clock.elapsedTime * 0.5
    crown.current.position.y = TOWER_HEIGHT + 1.1 + Math.sin(clock.elapsedTime * 1.2) * 0.12
  })
  const shaft = TOWER_HEIGHT - 0.9
  return (
    <group position={[pos[0], 0, pos[1]]} rotation={[0, facing, 0]}>
      <mesh position={[0, 0.25, 0]} rotation={[0, Math.PI / 6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.5, 2.9, 0.5, 6]} />
        <meshStandardMaterial color={COLORS.stone} flatShading />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[1.6, 2.1, 0.4, 6]} />
        <meshStandardMaterial color={COLORS.metal} flatShading />
      </mesh>
      <mesh position={[0, 0.9 + shaft / 2, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.95, shaft, 6]} />
        <meshStandardMaterial color={COLORS.stone} flatShading roughness={0.6} />
      </mesh>
      {TOWER_CARDS.map(([, y], i) => (
        <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.02, 0.07, 6, 6]} />
          <meshBasicMaterial color={[0.25, 1.9, 1.4]} toneMapped={false} />
        </mesh>
      ))}
      <group ref={crown} position={[0, TOWER_HEIGHT + 1.1, 0]}>
        <mesh>
          <octahedronGeometry args={[0.62]} />
          <meshBasicMaterial color={[0.4, 2.1, 1.6]} toneMapped={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2.4, 0, 0]}>
          <torusGeometry args={[1.15, 0.05, 6, 24]} />
          <meshStandardMaterial color={COLORS.paper} emissive={COLORS.mint} emissiveIntensity={0.5} />
        </mesh>
      </group>
      {jobs.map((_, i) => (
        <JobCard key={i} index={i} />
      ))}
      <group position={[0, TOWER_HEIGHT - 1.4, 0.9]}>
        <Sign text="EXPERIENCE" width={8.4} size={0.95} />
      </group>
      <pointLight position={[0, 5, 4.5]} color={COLORS.mint} intensity={34} distance={14} decay={1.8} />
    </group>
  )
}
