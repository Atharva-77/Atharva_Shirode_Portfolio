import { RoundedBox, Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Color, type Mesh, type ShaderMaterial } from 'three'
import { profile } from '../data/profile'
import { useStore } from '../store'
import { COLORS, ZONES } from './layout'
import { FONT_DISPLAY, FONT_MONO, SIGN_RAIL, SIGN_TEXT, useClickable } from './shared'

const screenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const screenFragment = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uHover;
  void main() {
    vec2 c = vUv - 0.5;
    float vig = 1.0 - dot(c, c) * 1.7;
    float scan = 0.5 + 0.5 * sin(vUv.y * 260.0);
    float roll = smoothstep(0.86, 1.0, 1.0 - abs(fract(vUv.y + uTime * 0.09) - 0.5) * 2.0);
    vec3 col = uColor * (0.045 + scan * 0.022 + roll * 0.05 + uHover * 0.05) * vig;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`

const LINES = [
  '> whoami',
  profile.name.toUpperCase(),
  profile.role,
  '',
  '> ls resume/',
  'experience  projects',
  'skills      education',
  '',
  '> open resume.pdf',
]

export function Terminal() {
  const { pos, facing } = ZONES.terminal
  const { hovered, handlers } = useClickable(() => {
    const s = useStore.getState()
    s.focus('terminal')
    s.setResumeOpen(true)
  })
  const near = useStore((s) => s.zone === 'terminal')
  const [shown, setShown] = useState(LINES.length)
  const mat = useRef<ShaderMaterial>(null!)
  const cursor = useRef<Mesh>(null!)
  const uniforms = useMemo(
    () => ({ uColor: { value: new Color(COLORS.phosphor) }, uTime: { value: 0 }, uHover: { value: 0 } }),
    [],
  )

  // Print the session again each time someone walks up.
  useEffect(() => {
    if (!near) return
    setShown(1)
    const id = setInterval(() => {
      setShown((n) => {
        if (n >= LINES.length) clearInterval(id)
        return Math.min(n + 1, LINES.length)
      })
    }, 260)
    return () => clearInterval(id)
  }, [near])

  useFrame(({ clock }) => {
    mat.current.uniforms.uTime.value = clock.elapsedTime
    mat.current.uniforms.uHover.value = hovered ? 1 : 0
    cursor.current.visible = clock.elapsedTime % 1 < 0.55
  })

  const lineH = 0.236
  const top = 1.06
  return (
    <group position={[pos[0], 0, pos[1]]} rotation={[0, facing, 0]}>
      <mesh position={[0, 0.15, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[3, 3.3, 0.3, 8]} />
        <meshStandardMaterial color={COLORS.stone} flatShading />
      </mesh>
      {/* Booth */}
      {[-2.3, 2.3].map((x) => (
        <mesh key={x} position={[x, 2.7, -0.7]} castShadow>
          <boxGeometry args={[0.28, 4.9, 1.9]} />
          <meshStandardMaterial color={COLORS.metal} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 2.7, -1.6]}>
        <boxGeometry args={[4.6, 4.9, 0.2]} />
        <meshStandardMaterial color={COLORS.stoneDark} flatShading />
      </mesh>
      <mesh position={[0, 5.4, -0.4]} castShadow>
        <boxGeometry args={[5.3, 0.9, 2.7]} />
        <meshStandardMaterial color={COLORS.stone} flatShading />
      </mesh>
      <Text font={FONT_DISPLAY} fontSize={0.62} position={[0, 5.4, 0.97]} anchorX="center" anchorY="middle" letterSpacing={0.12}>
        RESUME
        <meshBasicMaterial color={SIGN_TEXT} toneMapped={false} />
      </Text>
      {[-2.3, 2.3].map((x) => (
        <mesh key={x} position={[x, 2.7, 0.27]}>
          <boxGeometry args={[0.07, 4.7, 0.05]} />
          <meshBasicMaterial color={SIGN_RAIL} toneMapped={false} />
        </mesh>
      ))}

      {/* The computer */}
      <group {...handlers}>
        <RoundedBox args={[3.9, 0.9, 1.9]} radius={0.12} smoothness={2} position={[0, 0.75, 0.2]} castShadow>
          <meshStandardMaterial color="#c9bfa8" roughness={0.6} />
        </RoundedBox>
        <RoundedBox args={[3.8, 3, 1.5]} radius={0.22} smoothness={2} position={[0, 2.85, -0.4]} castShadow>
          <meshStandardMaterial color="#d8ceb6" roughness={0.6} />
        </RoundedBox>
        <mesh position={[0, 2.95, 0.36]}>
          <planeGeometry args={[3.35, 2.45]} />
          <meshStandardMaterial color="#3a382f" />
        </mesh>
        <group position={[0, 2.95, 0.38]}>
          <mesh>
            <planeGeometry args={[3.1, 2.24]} />
            <shaderMaterial ref={mat} vertexShader={screenVertex} fragmentShader={screenFragment} uniforms={uniforms} />
          </mesh>
          {LINES.slice(0, shown).map(
            (line, i) =>
              line && (
                <Text key={i} font={FONT_MONO} fontSize={0.175} position={[-1.38, top - 0.16 - i * lineH + 0.03, 0.02]} anchorX="left" anchorY="middle">
                  {line}
                  <meshBasicMaterial color={line.startsWith('>') ? [1.5, 1, 0.4] : [0.5, 1.4, 0.6]} toneMapped={false} />
                </Text>
              ),
          )}
          <mesh ref={cursor} position={[0.54, top - 0.13 - (LINES.length - 1) * lineH, 0.02]}>
            <planeGeometry args={[0.11, 0.2]} />
            <meshBasicMaterial color={[0.5, 1.4, 0.6]} toneMapped={false} />
          </mesh>
        </group>
        {/* Keyboard */}
        <group position={[0, 1.24, 0.72]} rotation={[0.16, 0, 0]}>
          <mesh>
            <boxGeometry args={[2.7, 0.1, 0.8]} />
            <meshStandardMaterial color="#4b4a45" />
          </mesh>
          {[0, 1, 2].map((r) => (
            <mesh key={r} position={[0, 0.08, -0.24 + r * 0.24]}>
              <boxGeometry args={[r === 2 ? 1.5 : 2.5, 0.07, 0.17]} />
              <meshStandardMaterial color="#efe6d0" />
            </mesh>
          ))}
        </group>
        <mesh position={[1.62, 1.52, 0.37]}>
          <circleGeometry args={[0.06, 8]} />
          <meshBasicMaterial color={[2.4, 0.8, 0.6]} toneMapped={false} />
        </mesh>
      </group>
      <pointLight position={[0, 3.2, 3.2]} color={COLORS.phosphor} intensity={24} distance={10} decay={1.8} />
    </group>
  )
}
