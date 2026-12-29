/** Datum als JJJJ-MM-TT, immer in deutscher Zeit. */
export type Datum = string
/** Ein beendeter Versuch: „aus“ ist der erste nicht geschaffte Tag. */
export type Versuch = { start: Datum; aus: number }
/** Gutschriften sind Tage, an denen die App schuld war. Sie gelten als geschafft, ohne Liegestütze. */
export type Stand = { start: Datum | null; tage: Record<Datum, number>; versuche?: Versuch[]; gutschriften?: Datum[] }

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
      /** aus: Ein Tag wurde verpasst, „tag“ ist dann dieser Tag. */
      phase: "laeuft" | "vorbei" | "aus"
      tag: number
      heute: number
      noch: number
      serie: number
      /** Auch aus früheren Versuchen. */
      laengste: number
      gesamt: number
      /** Je Tag seit dem Start: Ziel erreicht? */
      geschafft: boolean[]
    }

export const istGut = (stand: Stand, d: Datum) => stand.gutschriften?.includes(d) ?? false

export function lage(stand: Stand, heute: Datum): Lage {
  if (!stand.start && heute < ERSTER_TAG)
    return { phase: "vorher", nochTage: alsTag(ERSTER_TAG) - alsTag(heute) }
  const start = stand.start ?? heute
  const roh = Math.max(1, alsTag(heute) - alsTag(start) + 1)
  const tag = Math.min(roh, TAGE)
  const liste = tagesListe(start, tag)
  const zahlen = liste.map((d) => stand.tage[d] ?? 0)
  const alle = zahlen.map((n, i) => n > i || istGut(stand, liste[i]))
  const frueher = Math.max(0, ...(stand.versuche ?? []).map((v) => v.aus - 1))
  const gesamt = Object.values(stand.tage).reduce((a, b) => a + b, 0)
  // Ein verpasster Tag beendet den Versuch. Nur heute ist noch offen.
  const verpasst = alle.findIndex((ja, i) => !ja && (i < tag - 1 || roh > TAGE))
  if (verpasst >= 0)
    return {
      phase: "aus",
      tag: verpasst + 1,
      heute: stand.tage[heute] ?? 0,
      noch: 0,
      serie: 0,
      laengste: Math.max(frueher, verpasst),
      gesamt,
      geschafft: alle.slice(0, verpasst + 1),
    }
  const serie = alle.filter(Boolean).length
  const heuteZahl = roh > TAGE ? 0 : zahlen[tag - 1]
  return {
    phase: roh > TAGE ? "vorbei" : "laeuft",
    tag,
    heute: heuteZahl,
    noch: Math.max(0, tag - heuteZahl),
    serie,
    laengste: Math.max(frueher, serie),
    gesamt,
    geschafft: alle,
  }
}

export function plusEins(stand: Stand, heute: Datum): Stand {
  const { phase } = lage(stand, heute)
  if (phase === "vorher" || phase === "vorbei") return stand
  return {
    ...stand,
    start: stand.start ?? heute,
    tage: { ...stand.tage, [heute]: (stand.tage[heute] ?? 0) + 1 },
  }
}

/** Nach dem Ausscheiden heute wieder bei Tag 1 anfangen. Bisherige Liegestütze bleiben. */
export function neuStart(stand: Stand, heute: Datum): Stand {
  const l = lage(stand, heute)
  if (l.phase !== "aus" || !stand.start) return stand
  return { ...stand, start: heute, versuche: [...(stand.versuche ?? []), { start: stand.start, aus: l.tag }] }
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
    {
      const versuche = Array.isArray(s.versuche)
        ? s.versuche.filter((v) => istDatum(v?.start) && Number.isInteger(v.aus))
        : []
      const gutschriften = Array.isArray(s.gutschriften) ? s.gutschriften.filter(istDatum) : []
      return { start: s.start, tage: s.tage, ...(versuche.length && { versuche }), ...(gutschriften.length && { gutschriften }) }
    }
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
