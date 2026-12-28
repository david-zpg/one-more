import type { Best } from "./challenges"
import { ERSTER_TAG, tagesListe } from "./tage"
import type { Lage, Stand } from "./tage"

export type Abzeichen = { id: string; name: string; ist: number; ziel: number }

const reihe = (id: string, ist: number, ziele: number[], name: (n: string) => string): Abzeichen[] =>
  ziele.map((ziel) => ({ id: id + ziel, name: name(ziel.toLocaleString("de-DE")), ist: Math.min(ist, ziel), ziel }))

/** Was in allen Versuchen zusammen geschafft wurde. */
function rueckblick(l: Exclude<Lage, { phase: "vorher" }>, stand: Stand) {
  const alte = (stand.versuche ?? []).map((v) => ({ start: v.start, tage: v.aus - 1 }))
  const laeufe = [...alte, { start: stand.start ?? ERSTER_TAG, tage: l.geschafft.filter(Boolean).length }]
  const monate = new Map<string, number>()
  let doppelt = false
  for (const lauf of laeufe)
    tagesListe(lauf.start, lauf.tage).forEach((d, i) => {
      monate.set(d.slice(0, 7), (monate.get(d.slice(0, 7)) ?? 0) + 1)
      // An den ersten Tagen wäre das Doppelte geschenkt.
      if (i >= 9 && stand.tage[d] >= 2 * (i + 1)) doppelt = true
    })
  const laenge = (m: string) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 0)).getUTCDate()
  return {
    spaeter: laeufe[0].start !== ERSTER_TAG,
    anfang: laeufe[0].start === ERSTER_TAG && laeufe[0].tage > 0,
    monate: [...monate].filter(([m, n]) => n === laenge(m)).length,
    comeback: Math.max(0, ...laeufe.slice(1).map((x) => x.tage)),
    doppelt,
    besterTag: Math.max(0, ...Object.values(stand.tage)),
  }
}

/** Alles wird aus dem Stand berechnet, nichts extra gespeichert. */
export function abzeichen(l: Lage, best: Best, stand: Stand): Abzeichen[] {
  const da = l.phase === "vorher" ? null : l
  const r = da && rueckblick(da, stand)
  return [
    // Wer später dazukam, kann das nicht mehr schaffen und sieht es deshalb nicht.
    ...(r?.spaeter ? [] : [{ id: "anfang", name: "Seit dem 1. Januar", ist: r?.anfang ? 1 : 0, ziel: 1 }]),
    ...reihe("serie", da?.laengste ?? 0, [7, 30, 100, 200, 365], (n) => `${n} Tage in Folge`),
    ...reihe("gesamt", da?.gesamt ?? 0, [100, 1000, 10_000, 25_000, 50_000], (n) => `${n} insgesamt`),
    ...reihe("monat", r?.monate ?? 0, [1, 3, 6, 12], (n) => (n === "1" ? "Ein voller Monat" : `${n} volle Monate`)),
    ...reihe("tag", r?.besterTag ?? 0, [100, 250, 500], (n) => `${n} an einem Tag`),
    ...reihe("satz", best.satz ?? 0, [25, 50, 100], (n) => `${n} in einem Satz`),
    { id: "doppelt", name: "Doppelte Stufe", ist: r?.doppelt ? 1 : 0, ziel: 1 },
    { id: "comeback", name: "Zurückgekommen", ist: Math.min(7, r?.comeback ?? 0), ziel: 7 },
    ...reihe("minute", best.minute ?? 0, [30, 50], (n) => `${n} in 60 Sekunden`),
    ...reihe("pausenlos", best.pausenlos ?? 0, [50, 100], (n) => `${n} ohne Pause`),
    { id: "zeit50", name: "50 auf Zeit", ist: best.zeit50 ? 1 : 0, ziel: 1 },
    { id: "zeit100", name: "100 auf Zeit", ist: best.zeit100 ? 1 : 0, ziel: 1 },
  ]
}

/** Ab so vielen Liegestützen insgesamt. Wer jede Stufe schafft, ist an Tag 365 ganz oben. */
const LEVEL: [number, string][] = [
  [0, "Erste Stufe"],
  [50, "Warm geworden"],
  [250, "In Schwung"],
  [1000, "Standfest"],
  [2500, "Stark"],
  [5000, "Eisern"],
  [10_000, "Unermüdlich"],
  [20_000, "Unaufhaltsam"],
  [35_000, "Fast oben"],
  [50_000, "Gipfelblick"],
  [66_795, "Ganz oben"],
]
export function level(gesamt: number) {
  const i = LEVEL.filter(([ab]) => gesamt >= ab).length - 1
  return { nr: i + 1, name: LEVEL[i][1], von: LEVEL[i][0], bis: LEVEL[i + 1]?.[0] ?? null }
}
