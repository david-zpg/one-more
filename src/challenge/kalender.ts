import { ERSTER_TAG, TAGE, tagesListe } from "./tage"
import type { Datum, Stand } from "./tage"

export type TagArt = "ja" | "teil" | "nein" | "heute" | "kommt"
export type Monat = { name: string; leer: number; tage: { datum: Datum; tag: number; art: TagArt }[] }

const monatsname = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" })

/** Die 365 Tage ab dem Start, nach Monaten. „leer“ sind die freien Felder vor dem ersten Tag. */
export function monate(stand: Stand, heute: Datum): Monat[] {
  const start = stand.start ?? (heute < ERSTER_TAG ? ERSTER_TAG : heute)
  const r: Monat[] = []
  tagesListe(start, TAGE).forEach((datum, i) => {
    const d = new Date(`${datum}T00:00:00Z`)
    const name = monatsname.format(d)
    if (r.at(-1)?.name !== name) r.push({ name, leer: (d.getUTCDay() + 6) % 7, tage: [] })
    const n = stand.tage[datum] ?? 0
    const art = datum > heute ? "kommt" : n > i ? "ja" : datum === heute ? "heute" : n > 0 ? "teil" : "nein"
    r.at(-1)!.tage.push({ datum, tag: d.getUTCDate(), art })
  })
  return r
}
