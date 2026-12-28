import type { Art } from "../challenge/challenges"
import type { Datum } from "../challenge/tage"

/** Der zuletzt beendete Satz. */
export type Letzter = { datum: Datum; nr: number; /** Date.now() beim letzten Liegestütz */ ende: number; anzahl: number; art: Art | null }

export function uhr(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/** Online kann der letzte Satz noch fehlen, deshalb zählt auch der gemerkte. */
export const naechsteNr = (heute: Datum, online: number, letzter: Letzter | null) =>
  Math.max(online, letzter?.datum === heute ? letzter.nr : 0) + 1

/** Nach einer Stunde ist es keine Pause mehr. */
export const pauseSeit = (letzter: Letzter | null, jetzt: number) =>
  letzter && jetzt - letzter.ende < 3_600_000 ? letzter.ende : null

type Angaben = {
  /** Zeitpunkte der Liegestütze in Millisekunden. */
  reps: number[]
  nr: number
  pause: number | null
  /** Anzahl im Satz davor. */
  davor: number | null
  tag: { heute: number; ziel: number } | null
}

export function zusammenfassung({ reps, nr, pause, davor, tag }: Angaben): [string, string][] {
  const zeilen: [string, string][] = [["Satz heute", `Nummer ${nr}`]]
  if (reps.length > 1) {
    const dauer = reps[reps.length - 1] - reps[0]
    const tempo = (dauer / 1000 / (reps.length - 1)).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    zeilen.push(["Dauer", uhr(dauer)], ["Tempo", `${tempo} s je Liegestütz`])
  }
  if (pause !== null) zeilen.push(["Pause davor", uhr(pause)])
  if (davor !== null) {
    const mehr = reps.length - davor
    zeilen.push(["Zum Satz davor", mehr === 0 ? "gleich viele" : `${Math.abs(mehr)} ${mehr > 0 ? "mehr" : "weniger"}`])
  }
  if (tag) {
    const noch = tag.ziel - tag.heute
    zeilen.push(["Heute", `${tag.heute} von ${tag.ziel}, ${noch > 0 ? `noch ${noch}` : "geschafft"}`])
  }
  return zeilen
}

/** Spricht die Zahl oder piept, solange die vorige noch läuft. Sonst würden lange Zahlen abgehackt. */
export function sprecher(sprich: (text: string, ende: () => void) => void, piep: () => void, jetzt: () => number) {
  let belegtBis = -Infinity
  let nr = 0
  return (zahl: number) => {
    if (jetzt() < belegtBis) return piep()
    // Manche Handys melden das Ende nicht, darum gilt es spätestens nach 2,5 Sekunden.
    belegtBis = jetzt() + 2500
    const meine = ++nr
    sprich(String(zahl), () => {
      if (meine === nr) belegtBis = -Infinity
    })
  }
}

export type Ansage = "ton" | "stimme" | "stumm"
export const ANSAGEN: [Ansage, string][] = [
  ["ton", "Piepton"],
  ["stimme", "Stimme"],
  ["stumm", "Stumm"],
]
export const ladeAnsage = (text: string | null): Ansage => ANSAGEN.find(([a]) => a === text)?.[0] ?? "ton"
