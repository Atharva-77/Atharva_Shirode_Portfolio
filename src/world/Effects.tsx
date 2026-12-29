import { useFrame } from '@react-three/fiber'
import { useCallback, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Color, MathUtils, ShaderMaterial, Vector3 } from 'three'
import { fx } from '../fx'
import { Bullets } from './Bullets'
import { useDay } from './daylight'
import { COLORS } from './layout'

const vertex = /* glsl */ `
  attribute vec3 aVelocity;
  attribute vec3 aColor;
  attribute vec4 aLife; // birth, life, size, gravity
  uniform float uTime;
  uniform float uHeight;
  uniform float uDrag;
  varying vec3 vColor;
  varying float vAge;
  void main() {
    float t = uTime - aLife.x;
    vAge = t / aLife.y;
    vColor = aColor;
    vec3 p = position + aVelocity * (1.0 - exp(-uDrag * t)) / uDrag;
    p.y -= 0.5 * aLife.w * t * t;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aLife.z * (1.0 - 0.6 * vAge) * projectionMatrix[1][1] * uHeight * 0.5 / max(-mv.z, 0.1);
    // Not born yet, or burnt out: move it off screen.
    if (t < 0.0 || vAge >= 1.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
    }
  }`
const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAge;
  uniform float uSolid;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float soft = pow(max(1.0 - d, 0.0), 1.4);
    float fade = 1.0 - smoothstep(0.45, 1.0, vAge);
    float a = soft * fade;
    // Premultiplied: adds light at night, covers the bright sky by day.
    gl_FragColor = vec4(vColor * a, a * uSolid);
    #include <colorspace_fragment>
  }`

/** A fixed pool of points animated on the GPU; only newborn ones are uploaded. */
class Particles {
  geometry = new BufferGeometry()
  material: ShaderMaterial
  private next = 0
  private written = 0
  private attrs: BufferAttribute[]
  constructor(private max: number, drag: number) {
    const make = (name: string, size: number) => {
      const a = new BufferAttribute(new Float32Array(max * size), size)
      this.geometry.setAttribute(name, a)
      return a
    }
    this.attrs = [make('position', 3), make('aVelocity', 3), make('aColor', 3), make('aLife', 4)]
    this.attrs[3].array.fill(-1000)
    for (let i = 0; i < max; i++) this.attrs[3].setY(i, 1)
    this.material = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { uTime: { value: 0 }, uHeight: { value: 1 }, uDrag: { value: drag }, uSolid: { value: 0 } },
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      toneMapped: false,
    })
  }
  add(p: Vector3, v: Vector3, c: Color, birth: number, life: number, size: number, gravity: number) {
    const i = this.next
    this.attrs[0].setXYZ(i, p.x, p.y, p.z)
    this.attrs[1].setXYZ(i, v.x, v.y, v.z)
    this.attrs[2].setXYZ(i, c.r, c.g, c.b)
    this.attrs[3].setXYZW(i, birth, life, size, gravity)
    this.next = (i + 1) % this.max
    this.written++
  }
  update(time: number, height: number, solid: number) {
    const u = this.material.uniforms
    u.uTime.value = time
    u.uHeight.value = height
    u.uSolid.value = solid
    if (!this.written) return
    const n = Math.min(this.written, this.max)
    const from = (this.next - n + this.max) % this.max
    for (const a of this.attrs) {
      a.clearUpdateRanges()
      const head = Math.min(n, this.max - from)
      a.addUpdateRange(from * a.itemSize, head * a.itemSize)
      if (n > head) a.addUpdateRange(0, (n - head) * a.itemSize)
      a.needsUpdate = true
    }
    this.written = 0
  }
}

const PALETTE = [COLORS.amber, COLORS.mint, COLORS.coral, COLORS.phosphor, '#8fb4ff', '#ff8fd0'].map((c) => new Color(c).multiplyScalar(2.8))
const TRAIL = new Color(COLORS.amber).multiplyScalar(1.6)
const SHELLS = 12
const STREAK = 5
const RISE = 0.95

const p = new Vector3()
const v = new Vector3()
const dir = new Vector3()
const right = new Vector3()
const fwd = new Vector3()
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

/** One shell: climbs, flashes and bursts at the edge of the visitor's current view. */
function shell(pool: Particles, camera: { position: Vector3; getWorldDirection: (v: Vector3) => Vector3 }, now: number, side: number) {
  camera.getWorldDirection(fwd)
  const viewY = camera.position.y + fwd.y * 48
  fwd.setY(0).normalize()
  right.set(-fwd.z, 0, fwd.x)
  // Keep the middle clear so the bursts frame the name instead of hiding it.
  const across = side * rnd(12, 27)
  const x = camera.position.x + fwd.x * 48 + right.x * across
  const z = camera.position.z + fwd.z * 48 + right.z * across
  const top = Math.max(13, viewY + rnd(6, 17))
  for (let i = 0; i < 26; i++) {
    const u = i / 26
    p.set(x + rnd(-0.1, 0.1), top * (1 - (1 - u) ** 2), z)
    v.set(rnd(-0.3, 0.3), -1, rnd(-0.3, 0.3))
    pool.add(p, v, TRAIL, now + u * RISE, 0.45, 0.9, 0)
  }
  const main = PALETTE[Math.floor(Math.random() * PALETTE.length)]
  const accent = PALETTE[Math.floor(Math.random() * PALETTE.length)]
  const power = rnd(15, 23)
  const ring = Math.random() < 0.25
  p.set(x, top, z)
  pool.add(p, v.set(0, 0, 0), main, now + RISE, 0.4, 15, 0)
  for (let i = 0; i < 110; i++) {
    dir.randomDirection()
    if (ring) dir.setY(dir.y * 0.12).normalize()
    v.copy(dir).multiplyScalar(power * (i % 4 ? rnd(0.88, 1) : rnd(0.35, 0.6)))
    const life = rnd(1.4, 2.2)
    // Each spark is a few points on the same path, slightly behind each other: a streak.
    for (let k = 0; k < STREAK; k++) pool.add(p, v, i % 4 ? main : accent, now + RISE + k * 0.028, life, 1.15 - k * 0.17, 3.4)
  }
}

const HIT = new Color(COLORS.amber).multiplyScalar(2.6)

export function Effects() {
  const sparks = useMemo(() => new Particles(9000, 1.7), [])
  const time = useRef(0)
  const onHit = useCallback(
    (at: Vector3, heading: Vector3) => {
      sparks.add(at, v.set(0, 0, 0), HIT, time.current, 0.16, 2.4, 0)
      for (let i = 0; i < 12; i++) {
        v.randomDirection().multiplyScalar(rnd(3, 7)).addScaledVector(heading, -3)
        sparks.add(at, v, HIT, time.current, rnd(0.25, 0.5), 0.32, 9)
      }
    },
    [sparks],
  )
  const queue = useMemo<number[]>(() => [], [])

  useFrame(({ clock, camera, gl }) => {
    const now = clock.elapsedTime
    time.current = now
    const height = gl.domElement.height
    const solid = MathUtils.lerp(0.9, 0.12, useDay.getState().look.night)

    if (fx.shows > 0) {
      fx.shows--
      const from = Math.max(now, queue.at(-1) ?? 0)
      for (let i = 0; i < SHELLS; i++) queue.push(from + i * 0.4 + rnd(0, 0.15))
    }
    // Aim each shell as it launches, so the show follows a moving camera.
    while (queue.length && queue[0] <= now) {
      queue.shift()
      shell(sparks, camera, now, queue.length % 2 ? 1 : -1)
    }
    sparks.update(now, height, solid)
  })

  return (
    <>
      <points geometry={sparks.geometry} material={sparks.material} frustumCulled={false} renderOrder={5} />
      <Bullets onHit={onHit} />
    </>
  )
}
