export type Art = "minute" | "pausenlos" | "zeit50" | "zeit100"
/** „satz“ ist der beste Satz am Stück. Er entsteht nebenbei und bleibt für andere unsichtbar. */
export type Best = Partial<Record<Art | "satz", number>>
export type BestZeile = { art: Art | "satz"; name: string; wert: number; ich: boolean }
export type Lauf = { fertig: boolean; wert: number | null; anteil: number }

export const CHALLENGES: { art: Art; name: string; regel: string; einheit: string }[] = [
  { art: "minute", name: "60 Sekunden", regel: "So viele Liegestütze wie möglich in einer Minute.", einheit: "Liegestütze" },
  { art: "pausenlos", name: "Ohne Pause", regel: "So viele wie möglich. Nach 5 Sekunden ohne Liegestütz ist Schluss.", einheit: "Liegestütze" },
  { art: "zeit50", name: "50 auf Zeit", regel: "50 Liegestütze so schnell wie möglich.", einheit: "Minuten" },
  { art: "zeit100", name: "100 auf Zeit", regel: "100 Liegestütze so schnell wie möglich.", einheit: "Minuten" },
]

const MINUTE = 60_000
export const PAUSE = 5000
const MENGE: Partial<Record<Art, number>> = { zeit50: 50, zeit100: 100 }
const istZeit = (art: Art | "satz") => art === "zeit50" || art === "zeit100"

/** Stand einer Challenge. Alle Zeiten in Millisekunden, der Start ist der erste Liegestütz. */
export function lauf(art: Art, start: number | null, reps: number[], jetzt: number): Lauf {
  if (start === null) return { fertig: false, wert: null, anteil: 0 }
  if (art === "minute") {
    const seit = jetzt - start
    return {
      fertig: seit >= MINUTE,
      wert: reps.filter((t) => t - start <= MINUTE).length,
      anteil: Math.min(1, seit / MINUTE),
    }
  }
  if (art === "pausenlos") {
    let letzte = start
    let wert = 0
    for (const t of reps) {
      if (t - letzte >= PAUSE) break
      letzte = t
      wert++
    }
    const seit = jetzt - letzte
    return { fertig: seit >= PAUSE, wert, anteil: Math.min(1, seit / PAUSE) }
  }
  const menge = MENGE[art]!
  const fertig = reps.length >= menge
  return {
    fertig,
    wert: fertig ? Math.round((reps[menge - 1] - start) / 100) : null,
    anteil: Math.min(1, reps.length / menge),
  }
}

/** Bei Zeiten gewinnt die kürzere, sonst die größere Zahl. */
export const istBesser = (art: Art | "satz", neu: number, alt: number | undefined) =>
  alt === undefined || (istZeit(art) ? neu < alt : neu > alt)

export function verbindeBest(a: Best, b: Best): Best {
  const r = { ...a }
  for (const [art, wert] of Object.entries(b) as [Art | "satz", number][])
    if (istBesser(art, wert, r[art])) r[art] = wert
  return r
}

export function ladeBest(text: string | null): Best {
  const r: Best = {}
  try {
    const roh = JSON.parse(text ?? "{}") as Record<string, unknown> | null
    for (const art of ["minute", "pausenlos", "zeit50", "zeit100", "satz"] as const) {
      const n = roh?.[art]
      if (typeof n === "number" && Number.isInteger(n) && n > 0) r[art] = n
    }
  } catch {
    // kaputte Daten: neu anfangen
  }
  return r
}

export const wertText = (art: Art | "satz", wert: number) =>
  istZeit(art)
    ? `${Math.floor(wert / 600)}:${String(Math.floor((wert % 600) / 10)).padStart(2, "0")},${wert % 10}`
    : String(wert)

export function platzierteBeste(alle: BestZeile[], art: Art) {
  const liste = alle
    .filter((z) => z.art === art)
    .sort((a, b) => (istZeit(art) ? a.wert - b.wert : b.wert - a.wert) || a.name.localeCompare(b.name, "de"))
  return liste.map((z) => ({ ...z, platz: liste.findIndex((x) => x.wert === z.wert) + 1 }))
}
