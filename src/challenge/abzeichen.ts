import type { Best } from "./challenges"
import type { Lage } from "./tage"

export type Abzeichen = { id: string; name: string; ist: number; ziel: number }

const reihe = (id: string, ist: number, ziele: number[], name: (n: string) => string): Abzeichen[] =>
  ziele.map((ziel) => ({ id: id + ziel, name: name(ziel.toLocaleString("de-DE")), ist: Math.min(ist, ziel), ziel }))

/** Alles wird aus dem Stand berechnet, nichts extra gespeichert. */
export function abzeichen(l: Lage, best: Best): Abzeichen[] {
  const da = l.phase === "vorher" ? null : l
  return [
    ...reihe("serie", da?.laengste ?? 0, [7, 30, 100, 200, 365], (n) => `${n} Tage in Folge`),
    ...reihe("gesamt", da?.gesamt ?? 0, [100, 1000, 10_000, 50_000], (n) => `${n} insgesamt`),
    ...reihe("stufe", da ? da.geschafft.lastIndexOf(true) + 1 : 0, [50, 100, 200, 300], (n) => `Stufe ${n}`),
    ...reihe("minute", best.minute ?? 0, [30, 50], (n) => `${n} in 60 Sekunden`),
    ...reihe("pausenlos", best.pausenlos ?? 0, [50, 100], (n) => `${n} ohne Pause`),
    { id: "zeit50", name: "50 auf Zeit", ist: best.zeit50 ? 1 : 0, ziel: 1 },
    { id: "zeit100", name: "100 auf Zeit", ist: best.zeit100 ? 1 : 0, ziel: 1 },
  ]
}
