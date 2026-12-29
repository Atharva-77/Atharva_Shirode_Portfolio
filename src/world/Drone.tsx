import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Color, MathUtils, Vector3, type Group, type Mesh, type PointLight } from 'three'
import { fx } from '../fx'
import { readInput } from '../input'
import { useStore } from '../store'
import { BOXES, COLLIDERS, COLORS, DRIVE_RADIUS, DRONE_HEIGHT, MAX_HEIGHT, PEDESTALS, ZONES, ZONE_ORDER, getPose, toWorld } from './layout'
import { flight } from './flight'
import { sampleTour } from './tour'

const start = getPose('hub', null)

/** Live drone state, shared with the camera rig without going through React. */
export const drone = {
  pos: start.park.clone(),
  vel: new Vector3(),
  yaw: start.yaw,
  yawRate: 0,
  /** Vertical speed. */
  climb: 0,
}

const ACCEL = 24
const DRAG = 1.9
const GRIP = 5.5
const TURN = 2.3
const CLIMB = 8
const SIZE = 0.7

const pedestalSpots = PEDESTALS.map((p) => toWorld('arcade', p))
const GLOW = new Color(COLORS.mint)
const FIRE = new Color('#ff8a3a')
const fwd = new Vector3()
const side = new Vector3()
const prevVel = new Vector3()
const next = new Vector3()

function collide() {
  const p = drone.pos
  for (const [x, z, r, top] of COLLIDERS) {
    const dx = p.x - x
    const dz = p.z - z
    const d = Math.hypot(dx, dz) || 0.001
    if (d >= r + SIZE || p.y >= top) continue
    // Coming down on top of something: rest on it.
    if (p.y > top - 0.6) {
      p.y = top
      drone.climb = Math.max(0, drone.climb)
      continue
    }
    const nx = dx / d
    const nz = dz / d
    p.x = x + nx * (r + SIZE)
    p.z = z + nz * (r + SIZE)
    const into = drone.vel.x * nx + drone.vel.z * nz
    if (into < 0) {
      drone.vel.x -= nx * into * 1.35
      drone.vel.z -= nz * into * 1.35
    }
  }
  for (const [min, max] of BOXES) {
    // Push out through the nearest face.
    const exits = [min[0] - SIZE - p.x, max[0] + SIZE - p.x, min[1] - SIZE - p.y, max[1] + SIZE - p.y, min[2] - SIZE - p.z, max[2] + SIZE - p.z]
    if (exits.some((e, i) => (i % 2 ? e <= 0 : e >= 0))) continue
    const i = exits.reduce((best, e, k) => (Math.abs(e) < Math.abs(exits[best]) ? k : best), 0)
    const sign = i % 2 ? 1 : -1
    if (i < 2) {
      p.x += exits[i]
      if (drone.vel.x * sign < 0) drone.vel.x = 0
    } else if (i < 4) {
      p.y += exits[i]
      if (drone.climb * sign < 0) drone.climb = 0
    } else {
      p.z += exits[i]
      if (drone.vel.z * sign < 0) drone.vel.z = 0
    }
  }
  const d = Math.hypot(p.x, p.z)
  if (d > DRIVE_RADIUS) {
    const nx = p.x / d
    const nz = p.z / d
    p.x = nx * DRIVE_RADIUS
    p.z = nz * DRIVE_RADIUS
    const out = drone.vel.x * nx + drone.vel.z * nz
    if (out > 0) {
      drone.vel.x -= nx * out * 1.35
      drone.vel.z -= nz * out * 1.35
    }
  }
}

export function Drone() {
  const root = useRef<Group>(null!)
  const body = useRef<Group>(null!)
  const rotors = useRef<Group>(null!)
  const glow = useRef<Mesh>(null!)
  const light = useRef<PointLight>(null!)
  const nearPedestal = useRef<number | null>(null)
  const tilt = useRef({ pitch: 0, roll: 0 })

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const store = useStore.getState()
    const input = readInput()
    prevVel.copy(drone.vel)

    if (store.mode === 'focus' && !store.resumeOpen && (input.throttle || input.steer || input.lift)) {
      store.drive()
      nearPedestal.current = null
      drone.vel.set(0, 0, 0)
      drone.climb = 0
    }

    const mode = useStore.getState().mode
    if (mode === 'drive') {
      const { throttle, steer, lift } = store.resumeOpen ? { throttle: 0, steer: 0, lift: 0 } : input
      drone.yawRate = MathUtils.damp(drone.yawRate, steer * TURN, 7, dt)
      drone.yaw += drone.yawRate * dt
      fwd.set(-Math.sin(drone.yaw), 0, -Math.cos(drone.yaw))
      side.set(-fwd.z, 0, fwd.x)
      const push = ACCEL * (throttle < 0 ? 0.6 : 1)
      let along = drone.vel.dot(fwd) + throttle * push * dt
      let slip = drone.vel.dot(side)
      along *= Math.exp(-DRAG * dt)
      slip *= Math.exp(-GRIP * dt)
      drone.vel.copy(fwd).multiplyScalar(along).addScaledVector(side, slip)
      drone.pos.addScaledVector(drone.vel, dt)
      drone.climb = MathUtils.damp(drone.climb, lift * CLIMB, 5, dt)
      drone.pos.y = MathUtils.clamp(drone.pos.y + drone.climb * dt, DRONE_HEIGHT, MAX_HEIGHT)
      collide()

      // Which zone is the drone in?
      const zone =
        ZONE_ORDER.find((id) => Math.hypot(drone.pos.x - ZONES[id].pos[0], drone.pos.z - ZONES[id].pos[1]) < ZONES[id].radius) ?? null
      if (zone !== store.zone) store.enterZone(zone)

      // Approaching a pedestal opens its card; leaving closes it.
      const was = nearPedestal.current
      let now: number | null = null
      let best = Infinity
      pedestalSpots.forEach((p, i) => {
        const d = Math.hypot(drone.pos.x - p.x, drone.pos.z - p.z)
        if (drone.pos.y < 6 && d < (i === was ? 4 : 3.3) && d < best) {
          best = d
          now = i
        }
      })
      if (now !== was) {
        nearPedestal.current = now
        useStore.getState().setItem(now)
      }
    } else {
      if (mode === 'tour') {
        sampleTour(flight.time, 'drone', next)
        const dx = next.x - drone.pos.x
        const dz = next.z - drone.pos.z
        if (dx * dx + dz * dz > 1e-5) {
          const want = Math.atan2(-dx, -dz)
          const diff = Math.atan2(Math.sin(want - drone.yaw), Math.cos(want - drone.yaw))
          drone.yaw += diff * (1 - Math.exp(-4 * dt))
        }
      } else {
        next.lerpVectors(flight.fromPark, flight.goal.park, flight.ease)
        next.y += Math.sin(Math.PI * flight.ease) * flight.lift
        const diff = Math.atan2(Math.sin(flight.goal.yaw - flight.fromYaw), Math.cos(flight.goal.yaw - flight.fromYaw))
        drone.yaw = flight.fromYaw + diff * flight.ease
      }
      if (rawDt > 0) drone.vel.subVectors(next, drone.pos).divideScalar(Math.max(rawDt, 0.001)).clampLength(0, 18).setY(0)
      drone.pos.copy(next)
      drone.yawRate = MathUtils.damp(drone.yawRate, 0, 6, dt)
    }

    // Tilt into acceleration and turns.
    fwd.set(-Math.sin(drone.yaw), 0, -Math.cos(drone.yaw))
    const speed = drone.vel.dot(fwd)
    const accel = dt > 0 ? (speed - prevVel.dot(fwd)) / dt : 0
    const pitch = MathUtils.clamp(-accel * 0.014 - speed * 0.014, -0.42, 0.42)
    const roll = MathUtils.clamp(drone.yawRate * (0.1 + Math.abs(speed) * 0.022), -0.55, 0.55)
    tilt.current.pitch = MathUtils.damp(tilt.current.pitch, pitch, 6, dt)
    tilt.current.roll = MathUtils.damp(tilt.current.roll, roll, 6, dt)

    const t = clock.elapsedTime
    root.current.position.copy(drone.pos)
    root.current.position.y += Math.sin(t * 2.1) * 0.07
    root.current.rotation.y = drone.yaw
    body.current.rotation.set(tilt.current.pitch, 0, tilt.current.roll)
    rotors.current.children.forEach((r, i) => (r.rotation.y = t * (i % 2 ? 22 : -22)))
    glow.current.scale.setScalar(1 + Math.sin(t * 5) * 0.05 + Math.abs(speed) * 0.02)
    const firing = fx.shooting
    light.current.color.lerp(firing ? FIRE : GLOW, 1 - Math.exp(-10 * dt))
    light.current.intensity = (16 + Math.abs(speed) * 0.8) * (firing ? 1.7 + Math.sin(t * 70) * 0.5 : 1)
  })

  return (
    <group ref={root}>
      <group ref={body}>
        <mesh castShadow scale={[1, 0.52, 1.25]}>
          <icosahedronGeometry args={[0.62, 1]} />
          <meshStandardMaterial color={COLORS.paper} flatShading roughness={0.45} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0.2, 0.1]} scale={[1, 0.5, 1.3]}>
          <icosahedronGeometry args={[0.36, 1]} />
          <meshStandardMaterial color={COLORS.coral} flatShading roughness={0.4} />
        </mesh>
        {/* Visor */}
        <mesh position={[0, 0.03, -0.66]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.085, 0.34, 4, 8]} />
          <meshBasicMaterial color={[0.35, 2.4, 1.8]} toneMapped={false} />
        </mesh>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => (
          <group key={`${x}${z}`} position={[x * 0.78, 0.05, z * 0.72]}>
            <mesh position={[-x * 0.24, 0, -z * 0.2]} rotation={[0, Math.atan2(x, z), 0]}>
              <boxGeometry args={[0.1, 0.08, 0.7]} />
              <meshStandardMaterial color={COLORS.metal} flatShading />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.34, 0.045, 6, 18]} />
              <meshStandardMaterial color={COLORS.stone} flatShading emissive={COLORS.mint} emissiveIntensity={0.5} />
            </mesh>
          </group>
        ))}
        <group ref={rotors}>
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => (
            <mesh key={`${x}${z}`} position={[x * 0.78, 0.07, z * 0.72]}>
              <boxGeometry args={[0.6, 0.02, 0.06]} />
              <meshStandardMaterial color={COLORS.paper} />
            </mesh>
          ))}
        </group>
        <mesh ref={glow} position={[0, -0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.3, 0.05, 6, 20]} />
          <meshBasicMaterial color={[0.3, 2.2, 1.6]} toneMapped={false} />
        </mesh>
      </group>
      <pointLight ref={light} position={[0, -0.2, -0.3]} color={COLORS.mint} distance={9} decay={1.8} intensity={16} />
    </group>
  )
}
