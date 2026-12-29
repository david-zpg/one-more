import type { Datum } from "./tage"

/**
 * Ein Tag, der sich gutschreiben lässt. luecke: verpasst; start: der Tag vor dem eigenen Anfang;
 * zurueck: der verpasste Tag vor dem letzten Neustart.
 */
export type OffenerTag = { datum: Datum; tag: number; anzahl: number; art: "luecke" | "start" | "zurueck" }
export type GutPerson = { name: string; gut: { datum: Datum; tag: number }[]; offen: OffenerTag[] }

export const kurzesDatum = (d: Datum) => `${Number(d.slice(8))}.${Number(d.slice(5, 7))}.`

export function auswahlText(o: OffenerTag) {
  const am = `(${kurzesDatum(o.datum)})`
  if (o.art === "start") return `Einen Tag früher anfangen ${am}`
  return `Tag ${o.tag} ${am}, ${o.art === "zurueck" ? "Neustart wird rückgängig gemacht" : `${o.anzahl} von ${o.tag} gezählt`}`
}

/** Steht für alle sichtbar in der Rangliste. */
export function gutText(tage: number[] | undefined) {
  if (!tage?.length) return ""
  return tage.length > 2 ? `${tage.length} Tage gutgeschrieben` : `Tag ${tage.join(" und ")} gutgeschrieben`
}
