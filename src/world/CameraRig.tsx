import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils, Spherical, Vector3, type PerspectiveCamera } from 'three'
import { useStore } from '../store'
import { drone } from './Drone'
import { flight } from './flight'
import { getPose, type ZoneId } from './layout'
import { orbit, resetOrbit, useOrbitInput } from './orbit'
import { TOUR_SECONDS, sampleTour, tourZone } from './tour'

const look = getPose('hub', null).look.clone()
const wantCam = new Vector3()
const wantLook = new Vector3()
const offset = new Vector3()
const ball = new Spherical()
/** Smoothed copy of the visitor's view offset. */
const view = { yaw: 0, pitch: 0, zoom: 1 }
const CHASE_PITCH = 0.386
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Narrow screens see less sideways, so authored shots step back, up to a limit per zone. */
const MAX_PULL: Record<ZoneId, number> = { hub: 1.3, tower: 1.35, arcade: 1.55, terminal: 1.2 }
function pullBack(cam: Vector3, target: Vector3, aspect: number, max: number) {
  const k = MathUtils.clamp(1.35 / aspect, 1, max)
  if (k > 1) cam.sub(target).multiplyScalar(k).add(target)
}

export function CameraRig() {
  const size = useThree((s) => s.size)
  const lastRun = useRef(-1)
  const shift = useRef(0)
  useOrbitInput()

  // Negative priority: runs before the drone, which reads `flight`.
  useFrame(({ camera }, rawDt) => {
    const cam = camera as PerspectiveCamera
    const dt = Math.min(rawDt, 0.05)
    const { mode, run, zone, item } = useStore.getState()
    const aspect = size.width / size.height

    const fov = aspect < 1 ? 62 : 50
    if (cam.fov !== fov) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }

    // In portrait the panels fill the lower half, so slide the picture up.
    const wantShift = aspect < 1 && mode === 'focus' ? (item !== null ? 0.2 : 0.12) : 0
    shift.current = MathUtils.damp(shift.current, wantShift, 4, dt)
    if (shift.current > 0.001) cam.setViewOffset(size.width, size.height, 0, size.height * shift.current, size.width, size.height)
    else if (cam.view?.enabled) cam.clearViewOffset()

    if (run !== lastRun.current) {
      const first = lastRun.current === -1
      lastRun.current = run
      resetOrbit()
      if (mode === 'tour') {
        flight.time = 0
        sampleTour(0, 'drone', drone.pos)
      } else if (mode === 'focus' && zone) {
        flight.goal = getPose(zone, item, aspect < 1)
        flight.fromCam.copy(cam.position)
        flight.fromLook.copy(look)
        flight.fromPark.copy(drone.pos)
        flight.fromYaw = drone.yaw
        const dist = flight.fromPark.distanceTo(flight.goal.park)
        flight.lift = MathUtils.clamp((dist - 6) * 0.3, 0, 7)
        flight.duration = reduceMotion ? 0.01 : MathUtils.clamp(0.9 + dist * 0.05, 1, 2.6)
        flight.elapsed = 0
        if (first) flight.elapsed = flight.duration
      }
    }

    // Once the drone is moving again, drift back behind it.
    if (mode === 'drive' && !orbit.dragging && performance.now() - orbit.touched > 1200 && drone.vel.length() > 2) {
      orbit.yaw = MathUtils.damp(Math.atan2(Math.sin(orbit.yaw), Math.cos(orbit.yaw)), 0, 1.6, dt)
      orbit.pitch = MathUtils.damp(orbit.pitch, 0, 1.6, dt)
    }
    // Fixed shots allow a look around, not a walk behind the scenery.
    if (mode === 'focus') orbit.yaw = MathUtils.clamp(orbit.yaw, -1.2, 1.2)
    view.yaw = MathUtils.damp(view.yaw, orbit.yaw, 12, dt)
    view.pitch = MathUtils.damp(view.pitch, orbit.pitch, 12, dt)
    view.zoom = MathUtils.damp(view.zoom, orbit.zoom, 10, dt)

    if (mode === 'tour') {
      // Real elapsed time, so the tour lasts the same time at any frame rate.
      flight.time += Math.min(rawDt, 0.25)
      sampleTour(flight.time, 'cam', cam.position)
      sampleTour(flight.time, 'look', look)
      pullBack(cam.position, look, aspect, 1.35)
      const z = tourZone(flight.time)
      if (z !== zone) useStore.getState().setTourZone(z)
      if (flight.time >= TOUR_SECONDS) useStore.getState().endTour()
    } else if (mode === 'focus') {
      flight.elapsed = Math.min(flight.elapsed + dt, flight.duration)
      const u = flight.elapsed / flight.duration
      flight.ease = u * u * u * (u * (u * 6 - 15) + 10)
      wantCam.copy(flight.goal.cam)
      pullBack(wantCam, flight.goal.look, aspect, item !== null || !zone ? 1.2 : MAX_PULL[zone])
      ball.setFromVector3(offset.subVectors(wantCam, flight.goal.look))
      ball.theta += view.yaw
      ball.phi = MathUtils.clamp(ball.phi - view.pitch, 0.25, 1.75)
      ball.radius *= Math.min(view.zoom, 1.4)
      wantCam.setFromSpherical(ball).add(flight.goal.look)
      wantCam.y = Math.max(wantCam.y, 0.7)
      cam.position.lerpVectors(flight.fromCam, wantCam, flight.ease)
      cam.position.y += Math.sin(Math.PI * flight.ease) * flight.lift
      look.lerpVectors(flight.fromLook, flight.goal.look, flight.ease)
    } else {
      const angle = drone.yaw + view.yaw
      const fx = -Math.sin(angle)
      const fz = -Math.cos(angle)
      const pitch = MathUtils.clamp(CHASE_PITCH + view.pitch, -0.3, 1.3)
      const dist = (aspect < 1 ? 11.2 : 9.3) * view.zoom
      const back = Math.cos(pitch) * dist
      wantCam.set(drone.pos.x - fx * back, Math.max(0.6, drone.pos.y + Math.sin(pitch) * dist), drone.pos.z - fz * back)
      // Look further down as the drone climbs, and up when the view is tilted up.
      const ahead = 4.5 * Math.cos(pitch)
      const lookY = drone.pos.y + 1.1 - drone.pos.y * 0.16 + Math.max(0, CHASE_PITCH - pitch) * 9
      wantLook.set(drone.pos.x + fx * ahead, lookY, drone.pos.z + fz * ahead)
      cam.position.lerp(wantCam, 1 - Math.exp(-(orbit.dragging ? 12 : 3.4) * dt))
      look.lerp(wantLook, 1 - Math.exp(-5.5 * dt))
    }
    cam.lookAt(look)
  }, -1)

  return null
}
