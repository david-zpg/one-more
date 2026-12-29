import type { Satz } from "./saetze"
import { istGut, lage, TAGE, tagesListe } from "./tage"
import type { Datum, Stand } from "./tage"
import { plusTage } from "./wettbewerbe"

/** Sätze und Sekunden je Tag. */
export type Training = Record<Datum, { saetze: number; dauer: number }>

/** Was online steht, dazu die Sätze, die nur auf dem Handy liegen. */
export function mitOffenen(online: Training, offen: Satz[]): Training {
  const r = { ...online }
  for (const s of offen) {
    const alt = r[s.datum] ?? { saetze: 0, dauer: 0 }
    r[s.datum] = { saetze: alt.saetze + 1, dauer: alt.dauer + s.dauer }
  }
  return r
}

export function dauerText(s: number) {
  const teile = (a: number, ae: string, b: number, be: string) => (b ? `${a} ${ae} ${b} ${be}` : `${a} ${ae}`)
  if (s < 60) return `${s} s`
  if (s < 3600) return teile(Math.floor(s / 60), "min", s % 60, "s")
  return teile(Math.floor(s / 3600), "h", Math.floor((s % 3600) / 60), "min")
}

const liegestuetze = (n: number) => `${n.toLocaleString("de-DE")} ${n === 1 ? "Liegestütz" : "Liegestütze"}`
const wochentag = (d: Datum) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7
const montag = (d: Datum) => plusTage(d, -wochentag(d))
const abstandTage = (a: Datum, b: Datum) => (Date.parse(b) - Date.parse(a)) / 864e5
const erster = (stand: Stand) => stand.versuche?.[0]?.start ?? stand.start
/** Summe über alle Tage von a bis einschließlich b. */
const summe = (stand: Stand, a: Datum, b: Datum) =>
  Object.entries(stand.tage).reduce((n, [d, x]) => (d >= a && d <= b ? n + x : n), 0)

/** Die letzten acht Wochen, frühestens ab der eigenen ersten. */
export function wochen(stand: Stand, heute: Datum): { montag: Datum; summe: number }[] {
  const von = erster(stand)
  if (!von || von > heute) return []
  const anzahl = Math.min(8, abstandTage(montag(von), montag(heute)) / 7 + 1)
  return Array.from({ length: anzahl }, (_, i) => {
    const mo = plusTage(montag(heute), (i - anzahl + 1) * 7)
    return { montag: mo, summe: summe(stand, mo, plusTage(mo, 6)) }
  })
}

const TAGNAMEN = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"]

export function statistik(stand: Stand, heute: Datum) {
  const von = erster(stand)
  // Heute ist noch nicht fertig und nach Tag 365 kommt nichts mehr dazu.
  const ende = stand.start ? plusTage(stand.start, TAGE - 1) : heute
  const gestern = plusTage(heute, -1)
  const letzter = gestern < ende ? gestern : ende
  const tage = von ? abstandTage(von, letzter) + 1 : 0
  const mo = montag(heute)
  const l = lage(stand, heute)
  const alle = (TAGE * (TAGE + 1)) / 2
  return {
    /** Je Tag, auf eine Stelle gerundet. */
    schnitt: von && tage > 0 ? Math.round((summe(stand, von, letzter) / tage) * 10) / 10 : null,
    woche: {
      jetzt: summe(stand, mo, heute),
      davor: von && von <= plusTage(mo, -7) ? summe(stand, plusTage(mo, -7), plusTage(heute, -7)) : null,
      tag: TAGNAMEN[wochentag(heute)],
    },
    noch:
      l.phase === "aus"
        ? null
        : l.phase === "vorbei"
          ? { tage: 0, anzahl: 0 }
          : l.phase === "vorher"
            ? { tage: TAGE, anzahl: alle }
            : { tage: TAGE - l.tag + (l.noch ? 1 : 0), anzahl: alle - (l.tag * (l.tag + 1)) / 2 + l.noch },
  }
}

/** Was an einem Kalendertag war oder ansteht. */
export function tagText(stand: Stand, datum: Datum, heute: Datum, training: Training) {
  const l = lage(stand, heute)
  const n = stand.tage[datum] ?? 0
  const stufe = tagesListe(stand.start ?? "2027-01-01", TAGE).indexOf(datum) + 1
  if (l.phase === "aus" && stufe > l.tag) return n ? `${liegestuetze(n)}, nicht mehr in der Wertung` : "Nicht mehr in der Wertung"
  if (datum > heute) return `Ziel: ${liegestuetze(stufe)}`
  const t = training[datum]
  const text = `${n} von ${stufe} ${stufe === 1 ? "Liegestütz" : "Liegestützen"}`
  if (istGut(stand, datum)) return `Gutgeschrieben, ${text}`
  return t ? `${text} in ${t.saetze} ${t.saetze === 1 ? "Satz" : "Sätzen"}, ${dauerText(t.dauer)}` : text
}
