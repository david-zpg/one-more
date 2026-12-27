import { EXERCISES } from "../features/rep-counter/domain/exercises"
import { RepEngine } from "../features/rep-counter/domain/rep-engine"
import type { ExerciseDef, Frame } from "../features/rep-counter/domain/types"

/** Testaufnahme: nur Körperpunkte (Seitenverhältnis schon ausgeglichen), kein Bild. */
export type Aufnahme = {
  /** null = noch nicht nachgetragen. */
  echt: number | null
  art: "liegestuetz" | "kein-liegestuetz"
  notiz: string
  frames: Frame[]
}

const istBild = (f: unknown): f is Frame => {
  const { t, landmarks } = (f ?? {}) as Partial<Frame>
  return (
    typeof t === "number" &&
    Array.isArray(landmarks) &&
    landmarks.every((l) => [l?.x, l?.y, l?.z, l?.visibility].every((n) => typeof n === "number"))
  )
}

export function pruefeAufnahme(x: unknown): Aufnahme | null {
  const { echt, art, notiz, frames } = (x ?? {}) as Partial<Aufnahme>
  if (echt !== null && (typeof echt !== "number" || !Number.isInteger(echt) || echt < 0)) return null
  if (art !== "liegestuetz" && art !== "kein-liegestuetz") return null
  if (typeof notiz !== "string" || !Array.isArray(frames) || !frames.every(istBild)) return null
  return { echt, art, notiz, frames }
}

/** Spielt eine Aufnahme durch den Zähler. Negative Abweichung = zu wenig gezählt. */
export function auswerten({ frames, echt }: Aufnahme, def: ExerciseDef = EXERCISES.pushup) {
  const engine = new RepEngine(def)
  for (const f of frames) engine.step(f)
  const gezaehlt = engine.snapshot().count
  return { gezaehlt, echt, abweichung: echt === null ? null : gezaehlt - echt }
}
