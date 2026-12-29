import { Billboard, Sparkles, Stars } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, Color, type ShaderMaterial } from 'three'
import { skyArc, useDay } from './daylight'
import { COLORS } from './layout'

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const skyFragment = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  void main() {
    float h = normalize(vDir).y;
    vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.22, h));
    col = mix(col, uZenith, smoothstep(0.15, 0.8, h));
    col = mix(col, uZenith, smoothstep(0.0, -0.5, h));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`

function Dome() {
  const look = useDay((s) => s.look)
  const uniforms = useMemo(
    () => ({ uZenith: { value: new Color() }, uMid: { value: new Color() }, uHorizon: { value: new Color() } }),
    [],
  )
  uniforms.uZenith.value.set(look.zenith)
  uniforms.uMid.value.set(look.mid)
  uniforms.uHorizon.value.set(look.horizon)
  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[300, 32, 24]} />
      <shaderMaterial vertexShader={skyVertex} fragmentShader={skyFragment} uniforms={uniforms} side={1} depthWrite={false} />
    </mesh>
  )
}

const glowVertex = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const glowFragment = /* glsl */ `
  varying vec2 vP;
  uniform vec3 uColor;
  uniform float uStrength;
  uniform float uRays;
  uniform float uTime;
  void main() {
    float d = length(vP);
    float a = atan(vP.y, vP.x);
    float halo = pow(max(1.0 - d, 0.0), 2.6);
    float ray = pow(0.5 + 0.5 * cos(a * 12.0 + uTime * 0.12), 5.0) * pow(max(1.0 - d, 0.0), 1.5) * uRays;
    gl_FragColor = vec4(uColor, (halo + ray) * uStrength);
    #include <colorspace_fragment>
  }`

function Glow({ size, color, strength, rays = 0 }: { size: number; color: string; strength: number; rays?: number }) {
  const mat = useRef<ShaderMaterial>(null!)
  const uniforms = useMemo(
    () => ({ uColor: { value: new Color() }, uStrength: { value: 0 }, uRays: { value: rays }, uTime: { value: 0 } }),
    [rays],
  )
  uniforms.uColor.value.set(color)
  useFrame(({ clock }) => {
    mat.current.uniforms.uTime.value = clock.elapsedTime
  })
  return (
    <mesh position={[0, 0, -2]}>
      <planeGeometry args={[size, size]} />
      <shaderMaterial ref={mat} vertexShader={glowVertex} fragmentShader={glowFragment} uniforms={uniforms} uniforms-uStrength-value={strength} transparent depthWrite={false} blending={AdditiveBlending} />
    </mesh>
  )
}

function Sun() {
  const hour = useDay((s) => s.hour)
  if (hour < 5 || hour > 19) return null
  const pos = skyArc(hour, 6)
  // Deeper orange near the horizon.
  const low = 1 - Math.min(1, Math.max(0, pos[1] / 40))
  const disc = new Color(1.7, 1.12, 0.26).lerp(new Color(1.7, 0.55, 0.12), low)
  return (
    <Billboard position={pos}>
      <Glow size={105} color={low > 0.5 ? '#ff9a4d' : '#ffdf8a'} strength={0.75} rays={0.55} />
      <mesh>
        <circleGeometry args={[12, 40]} />
        <meshBasicMaterial color={disc} toneMapped={false} fog={false} />
      </mesh>
    </Billboard>
  )
}

const CRATERS = [[3.6, 4, 2.3], [-5, -0.6, 1.9], [2.4, -5.4, 2.1], [-2.4, 6, 1.3], [6.8, -1.6, 1.4], [-3.4, -6.6, 1.2], [0.2, 0.6, 1.1]] as const

function Moon() {
  const hour = useDay((s) => s.hour)
  if (hour > 7 && hour < 17) return null
  return (
    <Billboard position={skyArc(hour, 18)}>
      <Glow size={92} color="#a9c4ff" strength={0.6} />
      <mesh>
        <circleGeometry args={[12, 40]} />
        <meshBasicMaterial color={[1.25, 1.16, 0.98]} toneMapped={false} fog={false} />
      </mesh>
      {CRATERS.map(([x, y, r], i) => (
        <mesh key={i} position={[x, y, 0.3]}>
          <circleGeometry args={[r, 9]} />
          <meshBasicMaterial color="#d9c6a4" fog={false} />
        </mesh>
      ))}
    </Billboard>
  )
}

export function Sky() {
  const look = useDay((s) => s.look)
  return (
    <>
      <fog attach="fog" args={[look.horizon, 70, 260]} />
      <Dome />
      <Sun />
      <Moon />
      {look.night > 0.6 && <Stars radius={150} depth={60} count={2600} factor={6} saturation={0.2} fade speed={0.6} />}
      {look.night > 0.3 && (
        <Sparkles count={70} scale={[60, 9, 60]} position={[0, 5, 0]} size={3.4} speed={0.35} color={COLORS.amber} opacity={0.7} />
      )}
    </>
  )
}

export function SkyLight() {
  const look = useDay((s) => s.look)
  return (
    <>
      <hemisphereLight color={look.ambient} groundColor={look.ground} intensity={look.ambientPower} />
      <directionalLight
        position={[-22, 34, 20]}
        color={look.key}
        intensity={look.keyPower}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.05}
      >
        <orthographicCamera attach="shadow-camera" args={[-38, 38, 38, -38, 1, 100]} />
      </directionalLight>
    </>
  )
}
