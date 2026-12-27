import { POSE_LANDMARK_COUNT } from "../types"
import type { Frame, Landmark } from "../types"

export type PlankOptions = {
  /** 0 = Arme gestreckt, 1 = Schulter auf Handhöhe. */
  depth: number
  t: number
  legs?: "straight" | "knees"
  legVisibility?: number
  handVisibility?: number
}

/** Testhilfe: Hände stehen fest bei y = 1, die Schulter senkt sich. Armlänge 1. */
export function plankFrame(o: PlankOptions): Frame {
  const { depth, t, legs = "straight", legVisibility = 1, handVisibility = 1 } = o
  const lm = (x: number, y: number, visibility = 1): Landmark => ({ x, y, z: 0, visibility })
  const landmarks: Landmark[] = Array.from({ length: POSE_LANDMARK_COUNT }, () => lm(0, 0))
  const reach = 1 - depth
  for (const side of [0, 1]) {
    landmarks[11 + side] = lm(0, depth)
    landmarks[13 + side] = lm(-Math.sqrt(0.25 - (reach / 2) ** 2), depth + reach / 2)
    landmarks[15 + side] = lm(0, 1, handVisibility)
    landmarks[23 + side] = lm(1.2, depth + (0.8 - depth) * 0.4)
    const [knee, ankle] =
      legs === "straight"
        ? [lm(2.1, depth + (0.8 - depth) * 0.7, legVisibility), lm(3, 0.8, legVisibility)]
        : [lm(1.8, 0.95, legVisibility), lm(2.3, 0.6, legVisibility)]
    landmarks[25 + side] = knee
    landmarks[27 + side] = ankle
  }
  return { t, landmarks }
}

/** Testhilfe: Person steht und beugt die Arme (`curl` 0..1), die Hände wandern dabei nach oben. */
export function standingFrame(curl: number, t: number): Frame {
  const frame = plankFrame({ depth: 0, t })
  for (const side of [0, 1]) {
    frame.landmarks[13 + side] = { x: 0, y: 0.5, z: 0, visibility: 1 }
    frame.landmarks[15 + side] = {
      x: 0.5 * Math.sin(curl * 2.4),
      y: 0.5 + 0.5 * Math.cos(curl * 2.4),
      z: 0,
      visibility: 1,
    }
    frame.landmarks[23 + side] = { x: 0, y: 1, z: 0, visibility: 1 }
    frame.landmarks[25 + side] = { x: 0, y: 1.8, z: 0, visibility: 1 }
    frame.landmarks[27 + side] = { x: 0, y: 2.6, z: 0, visibility: 1 }
  }
  return frame
}
