import { PushupEngine } from "../features/rep-counter/domain/pushup-engine"
import type { Frame } from "../features/rep-counter/domain/types"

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
export function auswerten({ frames, echt }: Aufnahme) {
  const engine = new PushupEngine()
  for (const f of frames) engine.step(f)
  const gezaehlt = engine.snapshot().count
  return { gezaehlt, echt, abweichung: echt === null ? null : gezaehlt - echt }
}

const runde = (n: number | undefined) => Math.round((n ?? 0) * 1e4) / 1e4

export function baueAufnahme(frames: Frame[], echt: number | null, notiz: string): Aufnahme {
  return {
    echt,
    art: echt === 0 ? "kein-liegestuetz" : "liegestuetz",
    notiz,
    frames: frames.map(({ t, landmarks }) => ({
      t: Math.round(t),
      landmarks: landmarks.map((l) => ({
        x: runde(l.x),
        y: runde(l.y),
        z: runde(l.z),
        visibility: runde(l.visibility),
      })),
    })),
  }
}
