import { useState } from "react"
import { monate } from "./kalender"
import type { TagArt } from "./kalender"
import { tagText } from "./statistik"
import type { Training } from "./statistik"
import type { Datum, Stand } from "./tage"

const TEXT: Record<TagArt, string> = {
  ja: "geschafft",
  teil: "angefangen",
  nein: "verpasst",
  heute: "heute noch offen",
  kommt: "kommt noch",
  frei: "nicht mehr in der Wertung",
}

const langes = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })

export function Kalender({ stand, heute, training }: { stand: Stand; heute: Datum; training: Training }) {
  const [tag, setTag] = useState<Datum | null>(null)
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
          >
            <button aria-label={`${t.tag}. ${TEXT[t.art]}`} aria-pressed={t.datum === tag} onClick={() => setTag(t.datum === tag ? null : t.datum)}>
              {t.tag}
            </button>
          </li>
        ))}
      </ol>
      <p className="tag-info" aria-live="polite">
        {tag && monat.tage.some((t) => t.datum === tag) ? (
          <>
            <strong>{langes.format(new Date(`${tag}T00:00:00Z`))}</strong>
            {tagText(stand, tag, heute, training)}
          </>
        ) : (
          "Tippe auf einen Tag, um mehr zu sehen."
        )}
      </p>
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
