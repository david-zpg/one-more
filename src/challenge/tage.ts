/** Datum als JJJJ-MM-TT, immer in deutscher Zeit. */
export type Datum = string
export type Stand = { start: Datum | null; tage: Record<Datum, number> }

export const LEER: Stand = { start: null, tage: {} }
export const ERSTER_TAG: Datum = "2027-01-01"
export const TAGE = 365

const berlin = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
})
export function datumBerlin(jetzt = new Date()): Datum {
  const teil = Object.fromEntries(berlin.formatToParts(jetzt).map((p) => [p.type, p.value]))
  return `${teil.year}-${teil.month}-${teil.day}`
}

const alsTag = (d: Datum) => Date.parse(`${d}T00:00:00Z`) / 864e5
const alsDatum = (n: number): Datum => new Date(n * 864e5).toISOString().slice(0, 10)

export const tagesListe = (start: Datum, anzahl: number): Datum[] =>
  Array.from({ length: anzahl }, (_, i) => alsDatum(alsTag(start) + i))

export type Lage =
  | { phase: "vorher"; nochTage: number }
  | {
      phase: "laeuft" | "vorbei"
      tag: number
      heute: number
      noch: number
      serie: number
      laengste: number
      gesamt: number
      /** Je Tag seit dem Start: Ziel erreicht? */
      geschafft: boolean[]
    }

export function lage(stand: Stand, heute: Datum): Lage {
  if (!stand.start && heute < ERSTER_TAG)
    return { phase: "vorher", nochTage: alsTag(ERSTER_TAG) - alsTag(heute) }
  const start = stand.start ?? heute
  const roh = Math.max(1, alsTag(heute) - alsTag(start) + 1)
  const tag = Math.min(roh, TAGE)
  const zahlen = tagesListe(start, tag).map((d) => stand.tage[d] ?? 0)
  const geschafft = zahlen.map((n, i) => n > i)
  let lauf = 0
  let laengste = 0
  let bisGestern = 0
  geschafft.forEach((ja, i) => {
    if (i === tag - 1) bisGestern = lauf
    lauf = ja ? lauf + 1 : 0
    laengste = Math.max(laengste, lauf)
  })
  const heuteZahl = roh > TAGE ? 0 : zahlen[tag - 1]
  return {
    phase: roh > TAGE ? "vorbei" : "laeuft",
    tag,
    heute: heuteZahl,
    noch: Math.max(0, tag - heuteZahl),
    // Solange heute noch offen ist, gilt die Serie bis gestern.
    serie: roh > TAGE ? lauf : lauf || bisGestern,
    laengste,
    gesamt: Object.values(stand.tage).reduce((a, b) => a + b, 0),
    geschafft,
  }
}

export function plusEins(stand: Stand, heute: Datum): Stand {
  if (lage(stand, heute).phase !== "laeuft") return stand
  return {
    start: stand.start ?? heute,
    tage: { ...stand.tage, [heute]: (stand.tage[heute] ?? 0) + 1 },
  }
}

const istDatum = (d: unknown): d is Datum =>
  typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(alsTag(d))

export function lade(text: string | null): Stand {
  try {
    const s = JSON.parse(text ?? "null") as Stand | null
    if (
      s && istDatum(s.start) && s.tage && typeof s.tage === "object" &&
      Object.entries(s.tage).every(([d, n]) => istDatum(d) && Number.isInteger(n) && n >= 0)
    )
      return { start: s.start, tage: s.tage }
  } catch {
    // kaputte Daten: neu anfangen
  }
  return LEER
}

/** Nur zum Ansehen des Designs: Tag 23, 14 von 23 geschafft. */
export function beispiel(heute: Datum): Stand {
  const start = alsDatum(alsTag(heute) - 22)
  return { start, tage: Object.fromEntries(tagesListe(start, 23).map((d, i) => [d, i === 22 ? 14 : i + 1])) }
}

/** Hat genau dieser Satz das Tagesziel erreicht? */
export const stufeGeschafft = (vorher: number, anzahl: number, ziel: number | null) =>
  ziel !== null && vorher < ziel && vorher + anzahl >= ziel
