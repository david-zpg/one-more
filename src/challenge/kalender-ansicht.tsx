import { useState } from "react"
import { monate } from "./kalender"
import type { TagArt } from "./kalender"
import type { Datum, Stand } from "./tage"

const TEXT: Record<TagArt, string> = {
  ja: "geschafft",
  teil: "angefangen",
  nein: "verpasst",
  heute: "heute noch offen",
  kommt: "kommt noch",
  frei: "nicht mehr in der Wertung",
}

export function Kalender({ stand, heute }: { stand: Stand; heute: Datum }) {
  const alle = monate(stand, heute)
  const jetzt = alle.findIndex((m) => m.tage.some((t) => t.datum === heute))
  const [gewaehlt, setGewaehlt] = useState<number | null>(null)
  const nr = gewaehlt ?? (jetzt >= 0 ? jetzt : stand.start && heute > stand.start ? alle.length - 1 : 0)
  const monat = alle[nr]
  return (
    <section className="kalender">
      <div>
        <button aria-label="Monat zurück" disabled={nr === 0} onClick={() => setGewaehlt(nr - 1)}>
          ‹
        </button>
        <h2 aria-live="polite">{monat.name}</h2>
        <button aria-label="Monat vor" disabled={nr === alle.length - 1} onClick={() => setGewaehlt(nr + 1)}>
          ›
        </button>
      </div>
      <ol>
        {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((w) => (
          <li key={w} aria-hidden="true">
            {w}
          </li>
        ))}
        {monat.tage.map((t, i) => (
          <li
            key={t.datum}
            className={t.art}
            style={i === 0 ? { gridColumnStart: monat.leer + 1 } : undefined}
            aria-label={`${t.tag}. ${TEXT[t.art]}`}
          >
            <span>{t.tag}</span>
          </li>
        ))}
      </ol>
      <p className="legende" aria-hidden="true">
        {(["ja", "teil", "nein"] as const).map((a) => (
          <span key={a}>
            <i className={a} /> {TEXT[a]}
          </span>
        ))}
      </p>
    </section>
  )
}
