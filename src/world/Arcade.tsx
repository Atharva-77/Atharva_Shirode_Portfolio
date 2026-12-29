import { Text } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, CatmullRomCurve3, Color, MathUtils, Quaternion, Vector3, type Group } from 'three'
import { projects } from '../data/profile'
import { useStore } from '../store'
import { ARCADE_HALF, COLORS, PEDESTALS, ZONES } from './layout'
import { FONT_DISPLAY, Sign, useClickable } from './shared'

type P3 = [number, number, number]

function Rod({ a, b, r = 0.03 }: { a: P3; b: P3; r?: number }) {
  const { mid, quat, len } = useMemo(() => {
    const va = new Vector3(...a)
    const vb = new Vector3(...b)
    const dir = vb.clone().sub(va)
    const len = dir.length()
    return { mid: va.add(vb).multiplyScalar(0.5), len, quat: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()) }
  }, [a, b])
  return (
    <mesh position={mid} quaternion={quat}>
      <cylinderGeometry args={[r, r, len, 5]} />
      <meshStandardMaterial color={COLORS.paper} emissive={COLORS.paper} emissiveIntensity={0.25} />
    </mesh>
  )
}

const lit = (color: string, e = 0.35) => (
  <meshStandardMaterial color={color} emissive={color} emissiveIntensity={e} flatShading roughness={0.45} />
)

/** People connected to people. */
const FRIENDS: P3[] = [[0.85, 0.35, 0.1], [-0.75, 0.5, 0.3], [0.35, -0.75, 0.45], [-0.5, -0.55, -0.5], [0.15, 0.85, -0.45]]
const CENTER: P3 = [0, 0, 0]
function NetworkIcon() {
  return (
    <group>
      <mesh castShadow>
        <icosahedronGeometry args={[0.4, 1]} />
        {lit(COLORS.coral)}
      </mesh>
      {FRIENDS.map((p, i) => (
        <group key={i}>
          <mesh position={p}>
            <icosahedronGeometry args={[0.2, 0]} />
            {lit(i % 2 ? COLORS.mint : COLORS.amber)}
          </mesh>
          <Rod a={CENTER} b={p} />
        </group>
      ))}
    </group>
  )
}

/** Shopping bag being searched with a magnifier. */
function ShopIcon() {
  const handle = useMemo(
    () => new CatmullRomCurve3([[-0.24, 0.4], [-0.22, 0.72], [0, 0.86], [0.22, 0.72], [0.24, 0.4]].map(([x, y]) => new Vector3(x, y, 0))),
    [],
  )
  return (
    <group position={[0, -0.1, 0]}>
      <mesh castShadow rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 1]}>
        <cylinderGeometry args={[0.58, 0.72, 1.1, 4]} />
        {lit(COLORS.amber, 0.25)}
      </mesh>
      <mesh>
        <tubeGeometry args={[handle, 14, 0.045, 5]} />
        {lit(COLORS.paper, 0.2)}
      </mesh>
      <group position={[0.42, -0.12, 0.62]} rotation={[0, 0.2, -0.7]}>
        <mesh>
          <torusGeometry args={[0.3, 0.06, 6, 18]} />
          {lit(COLORS.coral, 0.5)}
        </mesh>
        <mesh>
          <circleGeometry args={[0.28, 18]} />
          <meshStandardMaterial color={COLORS.mint} emissive={COLORS.mint} emissiveIntensity={0.4} transparent opacity={0.45} side={2} />
        </mesh>
        <mesh position={[0, -0.55, 0]}>
          <cylinderGeometry args={[0.06, 0.07, 0.42, 6]} />
          {lit(COLORS.coral, 0.4)}
        </mesh>
      </group>
    </group>
  )
}

/** Globe with a map pin and a flight ring. */
function GlobeIcon() {
  return (
    <group>
      <mesh castShadow>
        <icosahedronGeometry args={[0.62, 1]} />
        {lit('#3f86d8', 0.3)}
      </mesh>
      {([[0.3, 0.32, 0.42, 0.24], [-0.42, 0.05, 0.38, 0.28], [0.1, -0.42, 0.4, 0.22], [-0.1, 0.3, -0.5, 0.3], [0.45, -0.1, -0.35, 0.26]] as const).map(([x, y, z, r]) => (
        <mesh key={x} position={[x, y, z]}>
          <icosahedronGeometry args={[r, 0]} />
          {lit('#48b58c', 0.3)}
        </mesh>
      ))}
      <group position={[0.2, 0.92, 0.2]} rotation={[0.15, 0, -0.15]}>
        <mesh>
          <sphereGeometry args={[0.17, 8, 6]} />
          {lit(COLORS.coral, 0.7)}
        </mesh>
        <mesh position={[0, -0.2, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.13, 0.28, 8]} />
          {lit(COLORS.coral, 0.7)}
        </mesh>
      </group>
      <mesh rotation={[Math.PI / 2.5, 0.3, 0]}>
        <torusGeometry args={[0.98, 0.025, 5, 32]} />
        {lit(COLORS.amber, 0.8)}
      </mesh>
    </group>
  )
}

/** Three-layer neural network. */
const LAYERS: P3[][] = [
  [-0.55, 0, 0.55].map((y): P3 => [-0.75, y, 0]),
  [-0.75, -0.25, 0.25, 0.75].map((y): P3 => [0, y, 0]),
  [-0.3, 0.3].map((y): P3 => [0.75, y, 0]),
]
function NeuralIcon() {
  return (
    <group>
      {LAYERS.map((layer, l) =>
        layer.map((p, i) => (
          <group key={`${l}${i}`}>
            <mesh position={p} castShadow>
              <icosahedronGeometry args={[0.16, 1]} />
              {lit([COLORS.mint, COLORS.coral, COLORS.amber][l], 0.5)}
            </mesh>
            {LAYERS[l + 1]?.map((q, j) => <Rod key={j} a={p} b={q} r={0.014} />)}
          </group>
        )),
      )}
    </group>
  )
}

function CrystalIcon() {
  return (
    <mesh castShadow scale={[0.7, 1, 0.7]}>
      <octahedronGeometry args={[0.9]} />
      {lit(COLORS.mint, 0.4)}
    </mesh>
  )
}

const ICONS: Record<string, () => React.JSX.Element> = {
  network: NetworkIcon,
  shop: ShopIcon,
  globe: GlobeIcon,
  neural: NeuralIcon,
}

const beamVertex = /* glsl */ `
  varying float vY;
  void main() {
    vY = uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const beamFragment = /* glsl */ `
  varying float vY;
  uniform vec3 uColor;
  uniform float uOn;
  void main() {
    gl_FragColor = vec4(uColor, pow(1.0 - vY, 2.0) * (0.2 + uOn * 0.25));
    #include <colorspace_fragment>
  }`

function Pedestal({ index }: { index: number }) {
  const beam = useMemo(() => ({ uColor: { value: new Color(COLORS.coral) }, uOn: { value: 0 } }), [])
  const project = projects[index]
  const active = useStore((s) => s.zone === 'arcade' && s.item === index)
  const { hovered, handlers } = useClickable(() => useStore.getState().focus('arcade', index))
  const icon = useRef<Group>(null!)
  const Icon = ICONS[project.icon] ?? CrystalIcon
  const on = active || hovered
  useFrame(({ clock }, dt) => {
    const g = icon.current
    const t = clock.elapsedTime
    g.rotation.y = Math.sin(t * 0.6 + index) * 0.55
    g.position.y = 3 + Math.sin(t * 1.3 + index * 1.4) * 0.1
    g.scale.setScalar(MathUtils.damp(g.scale.x, on ? 1.22 : 1, 8, dt))
  })
  return (
    <group position={PEDESTALS[index]} {...handlers}>
      <mesh position={[0, 0.16, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.55, 1.8, 0.32, 8]} />
        <meshStandardMaterial color={COLORS.stone} flatShading />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.95, 1.2, 1.2, 8]} />
        <meshStandardMaterial color={COLORS.metal} flatShading />
      </mesh>
      <mesh position={[0, 1.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1, 0.07, 6, 8]} />
        <meshBasicMaterial color={on ? [2.8, 0.85, 0.6] : [1.7, 0.46, 0.32]} toneMapped={false} />
      </mesh>
      {/* Projector beam */}
      <mesh position={[0, 2.5, 0]}>
        <cylinderGeometry args={[1.25, 0.9, 1.9, 20, 1, true]} />
        <shaderMaterial
          vertexShader={beamVertex}
          fragmentShader={beamFragment}
          uniforms={beam}
          uniforms-uOn-value={on ? 1 : 0}
          transparent
          depthWrite={false}
          side={2}
          blending={AdditiveBlending}
        />
      </mesh>
      <group ref={icon} position={[0, 3, 0]}>
        <Icon />
      </group>
      {/* Name plate */}
      <mesh position={[0, 0.7, 1.82]} rotation={[-0.3, 0, 0]} castShadow>
        <boxGeometry args={[3.5, 0.66, 0.12]} />
        <meshStandardMaterial color={COLORS.stoneDark} flatShading />
      </mesh>
      <Text
        font={FONT_DISPLAY}
        fontSize={Math.min(0.36, 5.6 / project.name.length)}
        position={[0, 0.72, 1.9]}
        rotation={[-0.3, 0, 0]}
        anchorX="center"
        anchorY="middle"
        color={COLORS.paper}
      >
        {project.name}
      </Text>
    </group>
  )
}

export function Arcade() {
  const { pos } = ZONES.arcade
  const half = ARCADE_HALF
  return (
    <group position={[pos[0], 0, pos[1]]}>
      {/* Marquee */}
      <group position={[0, 0, -3]}>
        {[-half, half].map((x) => (
          <mesh key={x} position={[x, 3.1, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.5, 6.2, 6]} />
            <meshStandardMaterial color={COLORS.stone} flatShading />
          </mesh>
        ))}
        <group position={[0, 6.2, 0]}>
          <Sign text="PROJECT ARCADE" width={half * 2 + 1.4} size={0.95} />
        </group>
      </group>
      {projects.map((_, i) => (
        <Pedestal key={i} index={i} />
      ))}
      <pointLight position={[-5, 5, 4]} color={COLORS.coral} intensity={36} distance={13} decay={1.8} />
      <pointLight position={[5, 5, 4]} color={COLORS.amber} intensity={36} distance={13} decay={1.8} />
    </group>
  )
}
