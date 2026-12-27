import { POSE_LANDMARK_COUNT } from "../types"
import type { Frame, Landmark } from "../types"

/** Testhilfe: Person von der Seite mit Ellenbogenwinkel `elbowDeg` und Rumpfneigung `tiltDeg` (0 = waagerecht). */
export function pushupFrame(
  elbowDeg: number,
  tiltDeg: number,
  t: number,
  hipVisibility = 1
): Frame {
  const elbow = (elbowDeg * Math.PI) / 180
  const tilt = (tiltDeg * Math.PI) / 180
  const lm = (x: number, y: number, visibility = 1): Landmark => ({ x, y, z: 0, visibility })
  const landmarks: Landmark[] = Array.from({ length: POSE_LANDMARK_COUNT }, () => lm(0, 0))
  for (const side of [0, 1]) {
    landmarks[11 + side] = lm(0, 0)
    landmarks[13 + side] = lm(0, 1)
    landmarks[15 + side] = lm(Math.sin(elbow), 1 - Math.cos(elbow))
    landmarks[23 + side] = lm(2 * Math.cos(tilt), 2 * Math.sin(tilt), hipVisibility)
  }
  return { t, landmarks }
}
