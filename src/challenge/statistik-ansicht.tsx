import { useState } from "react"
import { dauerText, statistik, wochen } from "./statistik"
import type { Training } from "./statistik"
import type { Datum, Stand } from "./tage"
import { plusTage } from "./wettbewerbe"

const kurz = (d: Datum) => `${Number(d.slice(8))}.${Number(d.slice(5, 7))}.`
const zahl = (n: number) => n.toLocaleString("de-DE")

export function Statistik({ stand, heute, training }: { stand: Stand; heute: Datum; training: Training }) {
  const s = statistik(stand, heute)
  const alle = wochen(stand, heute)
  const saetze = Object.values(training).reduce((n, t) => n + t.saetze, 0)
  const dauer = Object.values(training).reduce((n, t) => n + t.dauer, 0)
  const gesamt = Object.values(stand.tage).reduce((a, b) => a + b, 0)
  return (
    <section className="statistik">
      <h2>Statistik</h2>
      {alle.length > 1 && <Verlauf alle={alle} />}
      <dl>
        {s.woche.davor !== null && (
          <div>
            <dt>Letzte Woche bis {s.woche.tag}</dt>
            <dd>{zahl(s.woche.davor)}</dd>
          </div>
        )}
        {alle.length > 0 && (
          <div>
            <dt>Diese Woche bis jetzt</dt>
            <dd>{zahl(s.woche.jetzt)}</dd>
          </div>
        )}
        {s.schnitt !== null && (
          <div>
            <dt>Durchschnitt pro Tag</dt>
            <dd>{zahl(s.schnitt)}</dd>
          </div>
        )}
        {saetze > 0 && (
          <>
            <div>
              <dt>Zeit in Sätzen</dt>
              <dd>{dauerText(dauer)}</dd>
            </div>
            <div>
              <dt>Sätze</dt>
              <dd>
                {zahl(saetze)}, im Schnitt {zahl(Math.round(gesamt / saetze))}
              </dd>
            </div>
          </>
        )}
        {s.noch && (
          <>
            <div>
              <dt>Noch zu schaffen</dt>
              <dd>
                {s.noch.tage} {s.noch.tage === 1 ? "Tag" : "Tage"}
              </dd>
            </div>
            <div>
              <dt>Liegestütze bis zum Ziel</dt>
              <dd>{zahl(s.noch.anzahl)}</dd>
            </div>
          </>
        )}
      </dl>
    </section>
  )
}

function Verlauf({ alle }: { alle: { montag: Datum; summe: number }[] }) {
  const [gewaehlt, setGewaehlt] = useState<Datum | null>(null)
  const letzte = alle.length - 1
  const i = Math.max(-1, alle.findIndex((w) => w.montag === gewaehlt))
  const nr = i < 0 ? letzte : i
  const spitze = Math.max(1, ...alle.map((w) => w.summe))
  const name = (k: number) =>
    k === letzte ? "Diese Woche" : k === letzte - 1 ? "Letzte Woche" : `${kurz(alle[k].montag)} bis ${kurz(plusTage(alle[k].montag, 6))}`
  return (
    <div className="verlauf">
      <p aria-live="polite">
        <span>{name(nr)}</span>
        <strong>{zahl(alle[nr].summe)}</strong>
      </p>
      <div role="group" aria-label="Liegestütze je Woche">
        {alle.map((w, k) => (
          <button
            key={w.montag}
            aria-pressed={k === nr}
            aria-label={`${name(k)}: ${w.summe}`}
            onClick={() => setGewaehlt(w.montag)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setGewaehlt(w.montag)}
          >
            <i style={{ height: `${(w.summe / spitze) * 100}%` }} />
          </button>
        ))}
      </div>
      <p className="leise">
        <span>ab {kurz(alle[0].montag)}</span>
        <span>diese Woche</span>
      </p>
    </div>
  )
}
