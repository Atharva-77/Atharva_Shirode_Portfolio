import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Object3D,
  type Group,
  type InstancedMesh,
  type ShaderMaterial,
} from 'three'
import { useDay } from './daylight'
import { COLORS, ISLAND_RADIUS, LAMPS, PATHS, ZONES, ZONE_ORDER, rng, scatter } from './layout'

/* ---------- ground ---------- */

/** Underside of the island: rings that shrink and wobble as they go down. */
function makeRock(radius: number, depth: number, seed: number, segs = 26) {
  const rings = [
    [1, 0], [1.03, -0.06], [0.9, -0.2], [0.72, -0.4], [0.46, -0.64], [0.2, -0.86],
  ]
  const g = new CylinderGeometry(1, 1, 1, segs, rings.length - 1, true)
  const p = g.attributes.position as BufferAttribute
  const rand = rng(seed)
  const row = segs + 1
  rings.forEach(([r, y], j) => {
    for (let i = 0; i < row; i++) {
      const idx = j * row + i
      const a = (i / segs) * Math.PI * 2
      const jitter = j < 2 ? 0 : (rand() - 0.5) * 0.17
      const wob = j < 2 ? 0 : (rand() - 0.5) * 0.1
      const rr = radius * (r + jitter)
      p.setXYZ(idx, Math.cos(a) * rr, depth * (y + wob), Math.sin(a) * rr)
    }
    // Close the seam.
    p.setXYZ(j * row + segs, p.getX(j * row), p.getY(j * row), p.getZ(j * row))
  })
  // Taper to a point.
  const flat = g.toNonIndexed()
  const verts = Array.from(flat.attributes.position.array)
  const last = (rings.length - 1) * row
  for (let i = 0; i < segs; i++) {
    const a = last + i
    const b = last + i + 1
    verts.push(p.getX(b), p.getY(b), p.getZ(b), 0, -depth, 0, p.getX(a), p.getY(a), p.getZ(a))
  }
  const out = new BufferGeometry()
  out.setAttribute('position', new Float32BufferAttribute(verts, 3))
  out.computeVertexNormals()
  g.dispose()
  flat.dispose()
  return out
}

const gridVertex = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const gridFragment = /* glsl */ `
  varying vec2 vP;
  uniform vec3 uColor;
  uniform float uRadius;
  float grid(float cell, float width) {
    vec2 c = vP / cell;
    vec2 g = abs(fract(c - 0.5) - 0.5) / (fwidth(c) * width);
    return 1.0 - min(min(g.x, g.y), 1.0);
  }
  void main() {
    float line = grid(2.0, 1.1) * 0.22 + grid(10.0, 1.6) * 0.42;
    float edge = 1.0 - smoothstep(uRadius * 0.72, uRadius, length(vP));
    gl_FragColor = vec4(uColor, line * edge);
    #include <colorspace_fragment>
  }`

function Ground() {
  const look = useDay((s) => s.look)
  const rock = useMemo(() => makeRock(ISLAND_RADIUS + 0.4, 30, 7), [])
  const uniforms = useMemo(
    () => ({ uColor: { value: new Color('#7f9cff') }, uRadius: { value: ISLAND_RADIUS - 0.6 } }),
    [],
  )
  uniforms.uColor.value.set(look.grid)
  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[ISLAND_RADIUS + 0.4, 26]} />
        <meshStandardMaterial color={look.floor} roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[ISLAND_RADIUS - 0.6, 64]} />
        <shaderMaterial vertexShader={gridVertex} fragmentShader={gridFragment} uniforms={uniforms} transparent depthWrite={false} />
      </mesh>
      <mesh geometry={rock}>
        <meshStandardMaterial color={COLORS.stone} flatShading roughness={1} side={2} />
      </mesh>
      {/* Kerb around the edge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]}>
        <torusGeometry args={[ISLAND_RADIUS - 0.5, 0.28, 4, 26]} />
        <meshStandardMaterial color={COLORS.metal} flatShading roughness={0.7} />
      </mesh>
    </group>
  )
}

/* ---------- glowing pathways ---------- */

const pathVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const pathFragment = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uLength;
  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float rail = smoothstep(0.8, 0.86, x) * (1.0 - smoothstep(0.94, 1.0, x));
    float d = vUv.y * uLength;
    // Chevrons that travel along the path.
    float c = fract((d + x * 0.55) / 2.4 - uTime * 0.45);
    float chevron = smoothstep(0.0, 0.05, c) * (1.0 - smoothstep(0.13, 0.18, c)) * (1.0 - smoothstep(0.42, 0.5, x));
    float ends = smoothstep(0.0, 1.2, d) * smoothstep(0.0, 1.2, uLength - d);
    vec3 col = uColor * (0.10 + rail * 1.7 + chevron * 0.95);
    gl_FragColor = vec4(col, (0.30 + rail * 0.7 + chevron * 0.6) * ends);
    #include <colorspace_fragment>
  }`

function makeRibbon(curve: (typeof PATHS)[number]['curve'], width: number) {
  const n = 60
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(i / n)
    const t = curve.getTangentAt(i / n)
    const len = Math.hypot(t.x, t.z)
    const nx = (-t.z / len) * (width / 2)
    const nz = (t.x / len) * (width / 2)
    pos.push(p.x - nx, 0, p.z - nz, p.x + nx, 0, p.z + nz)
    uv.push(0, i / n, 1, i / n)
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

function Path({ index }: { index: number }) {
  const { curve, color } = PATHS[index]
  const mat = useRef<ShaderMaterial>(null!)
  const geometry = useMemo(() => makeRibbon(curve, 2), [curve])
  const uniforms = useMemo(
    () => ({ uColor: { value: new Color(color) }, uTime: { value: 0 }, uLength: { value: curve.getLength() } }),
    [curve, color],
  )
  useFrame(({ clock }) => {
    mat.current.uniforms.uTime.value = clock.elapsedTime
  })
  return (
    <mesh geometry={geometry} position={[0, 0.04 + index * 0.004, 0]}>
      <shaderMaterial
        ref={mat}
        vertexShader={pathVertex}
        fragmentShader={pathFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={2}
        toneMapped={false}
      />
    </mesh>
  )
}

/* ---------- streetlamps ---------- */

const poolFragment = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uStrength;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = pow(max(1.0 - d, 0.0), 2.0);
    gl_FragColor = vec4(uColor * a * uStrength, a);
    #include <colorspace_fragment>
  }`

/** Soft disc of light on the ground; far cheaper than a real point light. */
export function LightPool({ color, radius, strength = 0.5, y = 0.06 }: { color: string; radius: number; strength?: number; y?: number }) {
  const uniforms = useMemo(() => ({ uColor: { value: new Color(color) }, uStrength: { value: 0 } }), [color])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
      <circleGeometry args={[radius, 32]} />
      <shaderMaterial
        vertexShader={pathVertex}
        fragmentShader={poolFragment}
        uniforms={uniforms}
        uniforms-uStrength-value={strength}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </mesh>
  )
}

function Lamp({ index }: { index: number }) {
  const night = useDay((s) => s.look.night)
  const { pos, angle } = LAMPS[index]
  return (
    <group position={pos} rotation={[0, angle, 0]}>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.34, 0.36, 6]} />
        <meshStandardMaterial color={COLORS.metal} flatShading />
      </mesh>
      <mesh position={[0, 2, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.11, 3.8, 6]} />
        <meshStandardMaterial color={COLORS.stone} flatShading />
      </mesh>
      <mesh position={[0, 3.86, 0.4]}>
        <boxGeometry args={[0.1, 0.1, 0.95]} />
        <meshStandardMaterial color={COLORS.stone} flatShading />
      </mesh>
      <mesh position={[0, 3.74, 0.82]}>
        <coneGeometry args={[0.42, 0.32, 6]} />
        <meshStandardMaterial color={COLORS.metal} flatShading />
      </mesh>
      <mesh position={[0, 3.53, 0.82]}>
        <icosahedronGeometry args={[0.2, 1]} />
        <meshBasicMaterial color={[0.9 + night * 1.9, 0.8 + night * 0.7, 0.62 - night * 0.12]} toneMapped={false} />
      </mesh>
      <group position={[0, 0, 0.82]}>
        <LightPool color={COLORS.amber} radius={4.2} strength={0.6 * night} y={0.07 + index * 0.002} />
      </group>
      {/* A few real lights so nearby geometry picks up the warmth. */}
      {index % 2 === 0 && <pointLight position={[0, 3.2, 0.9]} color={COLORS.amber} intensity={26 * night} distance={13} decay={1.8} />}
    </group>
  )
}

/* ---------- props ---------- */

const dummy = new Object3D()

interface Spot {
  x: number
  y: number
  z: number
  sx: number
  sy: number
  ry: number
}

function Instances({ spots, color, children, shadow = true }: { spots: Spot[]; color: string; children: React.ReactNode; shadow?: boolean }) {
  const ref = useRef<InstancedMesh>(null!)
  useLayoutEffect(() => {
    spots.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z)
      dummy.scale.set(s.sx, s.sy, s.sx)
      dummy.rotation.set(0, s.ry, 0)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [spots])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, spots.length]} castShadow={shadow} receiveShadow>
      {children}
      <meshStandardMaterial color={color} flatShading roughness={0.9} />
    </instancedMesh>
  )
}

function Trees() {
  const { trunks, low, high } = useMemo(() => {
    const t = scatter(34, 21, 10, 33.5)
    const mk = (y: number, w: number, h: number): Spot[] =>
      t.map((o) => {
        const k = 0.8 + o.s * 0.75
        return { x: o.x, y: y * k, z: o.z, sx: w * k, sy: h * k, ry: o.r }
      })
    return { trunks: mk(0.4, 1, 1), low: mk(1.6, 1, 1), high: mk(2.6, 0.7, 0.8) }
  }, [])
  return (
    <>
      <Instances spots={trunks} color="#5a4a5e">
        <cylinderGeometry args={[0.13, 0.2, 0.9, 5]} />
      </Instances>
      <Instances spots={low} color="#1f6b6a">
        <coneGeometry args={[1.05, 1.9, 6]} />
      </Instances>
      <Instances spots={high} color="#2c8b7c">
        <coneGeometry args={[1.05, 1.9, 6]} />
      </Instances>
    </>
  )
}

/** Server racks with status lights: this is a tech island, after all. */
function Servers() {
  const { racks, leds } = useMemo(() => {
    const s = scatter(9, 90, 14, 32)
    const rand = rng(4)
    const racks: Spot[] = s.map((o) => ({ x: o.x, y: 0.95, z: o.z, sx: 1, sy: 1, ry: Math.atan2(-o.x, -o.z) }))
    const leds: (Spot & { c: string })[] = []
    for (const r of racks)
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++) {
          if (rand() < 0.35) continue
          const lx = -0.3 + j * 0.3
          const c = Math.cos(r.ry)
          const sn = Math.sin(r.ry)
          leds.push({
            x: r.x + lx * c + 0.46 * sn, y: 0.4 + i * 0.3, z: r.z - lx * sn + 0.46 * c,
            sx: 1, sy: 1, ry: r.ry, c: rand() < 0.7 ? COLORS.mint : COLORS.amber,
          })
        }
    return { racks, leds }
  }, [])
  const ref = useRef<InstancedMesh>(null!)
  useLayoutEffect(() => {
    const col = new Color()
    leds.forEach((l, i) => {
      dummy.position.set(l.x, l.y, l.z)
      dummy.scale.set(1, 1, 1)
      dummy.rotation.set(0, l.ry, 0)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
      ref.current.setColorAt(i, col.set(l.c).multiplyScalar(1.7))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [leds])
  return (
    <>
      <Instances spots={racks} color={COLORS.metal}>
        <boxGeometry args={[1.2, 1.9, 0.9]} />
      </Instances>
      <instancedMesh ref={ref} args={[undefined, undefined, leds.length]}>
        <boxGeometry args={[0.16, 0.07, 0.04]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </>
  )
}

/** Smaller rocks drifting around the main island. */
function Drifters() {
  const group = useRef<Group>(null!)
  const rocks = useMemo(() => {
    const rand = rng(33)
    return Array.from({ length: 11 }, (_, i) => {
      const a = (i / 11) * Math.PI * 2 + rand() * 0.4
      const d = 46 + rand() * 24
      const r = 1.6 + rand() * 3.2
      return {
        geo: makeRock(r, r * 1.5, i + 60, 8),
        r,
        pos: [Math.cos(a) * d, -9 + rand() * 19, Math.sin(a) * d] as [number, number, number],
        tree: rand() < 0.6,
        phase: rand() * 6,
      }
    })
  }, [])
  useFrame(({ clock }) => {
    group.current.children.forEach((c, i) => {
      c.position.y = rocks[i].pos[1] + Math.sin(clock.elapsedTime * 0.4 + rocks[i].phase) * 0.7
    })
  })
  return (
    <group ref={group}>
      {rocks.map((r, i) => (
        <group key={i} position={r.pos}>
          <mesh geometry={r.geo}>
            <meshStandardMaterial color={COLORS.stone} emissive="#1a2658" emissiveIntensity={0.35} flatShading side={2} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[r.r, 8]} />
            <meshStandardMaterial color="#24505e" flatShading />
          </mesh>
          {r.tree && (
            <mesh position={[0, 1.1, 0]}>
              <coneGeometry args={[0.8, 2.2, 6]} />
              <meshStandardMaterial color="#2c8b7c" flatShading />
            </mesh>
          )}
        </group>
      ))}
    </group>
  )
}

export function Island() {
  const night = useDay((s) => s.look.night)
  return (
    <>
      <Ground />
      {PATHS.map((_, i) => (
        <Path key={i} index={i} />
      ))}
      {LAMPS.map((_, i) => (
        <Lamp key={i} index={i} />
      ))}
      {ZONE_ORDER.map((id, i) => {
        const z = ZONES[id]
        return (
          <group key={id} position={[z.pos[0], 0.05 + i * 0.001, z.pos[1]]}>
            <LightPool color={z.color} radius={z.radius} strength={0.08 + 0.14 * night} />
          </group>
        )
      })}
      <Trees />
      <Servers />
      <Drifters />
    </>
  )
}
