/** Requests from the buttons and keys, read by the effects each frame. */
export const fx = {
  /** Firework shows waiting to be launched. */
  shows: 0,
  /** The drone keeps shooting for as long as this is held. */
  shooting: false,
  /** Single shots still owed, so even the quickest tap fires once. */
  shots: 0,
}

export const launchFireworks = () => {
  fx.shows = Math.min(fx.shows + 1, 3)
}
export const shootOnce = () => {
  fx.shots = 1
}
export const startShooting = () => {
  fx.shooting = true
  shootOnce()
}
export const stopShooting = () => {
  fx.shooting = false
}
