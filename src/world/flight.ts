import { Vector3 } from 'three'
import { getPose, type Pose } from './layout'

/** Progress of the current scripted camera move, shared by the camera and drone. */
export const flight = {
  /** Eased 0..1 progress of a focus glide. */
  ease: 1,
  /** Tour clock in seconds. */
  time: 0,
  duration: 1,
  elapsed: 1,
  lift: 0,
  goal: getPose('hub', null) as Pose,
  fromCam: new Vector3(),
  fromLook: new Vector3(),
  fromPark: new Vector3(),
  fromYaw: 0,
}
