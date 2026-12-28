import type { Art } from "./challenges"
import type { Datum } from "./tage"

/** Ein Satz vor der Kamera. Die Kennung verhindert, dass er doppelt zählt. */
export type Satz = {
  id: string
  datum: Datum
  /** Zeitpunkt des ersten Liegestützes. */
  beginn: string
  /** Sekunden */
  dauer: number
  anzahl: number
  art: Art | null
}

/** Nimmt den Satz neu auf oder ersetzt seine bisherige Fassung. */
export const merke = (liste: Satz[], satz: Satz) => [...liste.filter((s) => s.id !== satz.id), satz]

/** Entfernt, was online angekommen ist, außer der Satz ging inzwischen weiter. */
export const ohneGesendete = (liste: Satz[], gesendet: Satz[]) =>
  liste.filter((s) => !gesendet.some((g) => g.id === s.id && g.anzahl === s.anzahl && g.dauer === s.dauer))

export function ladeSaetze(text: string | null): Satz[] {
  try {
    const roh = JSON.parse(text ?? "[]") as (Partial<Satz> | null)[]
    return roh.filter(
      (s): s is Satz =>
        typeof s?.id === "string" && typeof s.datum === "string" && typeof s.beginn === "string" &&
        Number.isInteger(s.anzahl) && Number.isInteger(s.dauer)
    )
  } catch {
    return []
  }
}
