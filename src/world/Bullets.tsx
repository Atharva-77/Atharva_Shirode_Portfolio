import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Object3D, SphereGeometry, Vector3, type InstancedMesh } from 'three'
import { fx } from '../fx'
import { drone } from './Drone'
import { BOXES, COLLIDERS } from './layout'

const MAX = 32
const INTERVAL = 0.09
const SPEED = 46
const LIFE = 1.2
/** Distance checked per collision step, so fast shots cannot skip a lamp. */
const STEP = 0.5

const shape = new SphereGeometry(1, 10, 8).scale(0.13, 0.13, 0.75)

type Bullet = { pos: Vector3; dir: Vector3; speed: number; age: number; alive: boolean }

const blocked = ({ x, y, z }: Vector3) =>
  COLLIDERS.some(([cx, cz, r, top]) => y < top && Math.hypot(x - cx, z - cz) < r * 0.8) ||
  BOXES.some(([a, b]) => x > a[0] && x < b[0] && y > a[1] && y < b[1] && z > a[2] && z < b[2])

/** Glowing shots from the drone's nose. `onHit` draws the sparks where one lands. */
export function Bullets({ onHit }: { onHit: (at: Vector3, dir: Vector3) => void }) {
  const mesh = useRef<InstancedMesh>(null!)
  const dummy = useMemo(() => new Object3D(), [])
  const gun = useRef({ wait: 0, next: 0 })
  const bullets = useMemo<Bullet[]>(
    () => Array.from({ length: MAX }, () => ({ pos: new Vector3(), dir: new Vector3(), speed: 0, age: 0, alive: false })),
    [],
  )

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const g = gun.current

    for (const b of bullets) {
      if (!b.alive) continue
      b.age += dt
      if (b.age > LIFE) b.alive = false
      for (let left = b.speed * dt; b.alive && left > 0; left -= STEP) {
        b.pos.addScaledVector(b.dir, Math.min(left, STEP))
        if (blocked(b.pos)) {
          b.alive = false
          onHit(b.pos, b.dir)
        }
      }
    }

    g.wait = Math.max(0, g.wait - dt)
    if ((fx.shooting || fx.shots > 0) && g.wait === 0) {
      fx.shots = 0
      g.wait = INTERVAL
      const b = bullets[g.next]
      g.next = (g.next + 1) % MAX
      b.dir.set(-Math.sin(drone.yaw), 0, -Math.cos(drone.yaw))
      b.pos.copy(drone.pos).addScaledVector(b.dir, 1.3)
      b.speed = SPEED + Math.max(0, drone.vel.dot(b.dir))
      b.age = 0
      b.alive = true
    }

    bullets.forEach((b, i) => {
      dummy.position.copy(b.pos)
      dummy.rotation.y = Math.atan2(b.dir.x, b.dir.z)
      // Shrinks away at the end of its range.
      dummy.scale.setScalar(b.alive ? Math.min(1, (LIFE - b.age) * 6) : 0)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[shape, undefined, MAX]} frustumCulled={false}>
      <meshBasicMaterial color={[3.2, 1.05, 0.3]} toneMapped={false} />
    </instancedMesh>
  )
}
