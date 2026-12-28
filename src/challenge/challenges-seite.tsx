import { useState } from "react"
import type { Datum } from "./tage"
import { Wettbewerbe } from "./wettbewerbe-seite"
import type { WettAktion } from "./wettbewerbe-seite"
import type { Wettbewerb } from "./wettbewerbe"
import { CHALLENGES, platzierteBeste, wertText } from "./challenges"
import type { Art, Best, BestZeile } from "./challenges"

type Props = {
  best: Best
  zeilen: BestZeile[]
  angemeldet: boolean
  wettbewerbe: Wettbewerb[] | null
  /** Der letzte Versuch zu laden ist gescheitert. */
  fehler: boolean
  heute: Datum
  onStart: (art: Art) => void
  onAktion: (a: WettAktion) => Promise<string>
  onAnmelden: () => void
}

export function Challenges(props: Props) {
  const [kurz, setKurz] = useState(false)
  const { wettbewerbe, fehler, heute, angemeldet, onAktion, onAnmelden } = props
  return (
    <main className="seite">
      <h1>Challenges</h1>
      <div className="umschalter">
        <button aria-pressed={!kurz} onClick={() => setKurz(false)}>
          Mit anderen
        </button>
        <button aria-pressed={kurz} onClick={() => setKurz(true)}>
          Kurz und sofort
        </button>
      </div>
      {kurz ? (
        <Kurz {...props} />
      ) : angemeldet ? (
        <>
          <p className="leise">Jeder Satz zählt automatisch für alle Challenges, bei denen du dabei bist.</p>
          <Wettbewerbe liste={wettbewerbe} fehler={fehler} heute={heute} onAktion={onAktion} />
        </>
      ) : (
        <>
          <p>Such dir einen Spitznamen aus, dann kannst du gegen die anderen antreten.</p>
          <button className="haupt" onClick={onAnmelden}>
            Anmelden
          </button>
        </>
      )}
    </main>
  )
}

function Kurz({ best, zeilen, angemeldet, onStart }: Props) {
  return (
    <>
      <p className="leise">
        Jeder gezählte Liegestütz zählt auch für deine Tagesstufe. Die Zeit startet mit dem ersten.
      </p>
      {CHALLENGES.map(({ art, name, regel }) => {
        const liste = platzierteBeste(zeilen, art)
        const rekord = best[art]
        return (
          <section key={art} className="challenge">
            <h2>{name}</h2>
            <p>{regel}</p>
            {rekord !== undefined && (
              <p>
                Dein Rekord: <strong>{wertText(art, rekord)}</strong>
              </p>
            )}
            <button className="haupt" onClick={() => onStart(art)} aria-label={`${name} starten`}>
              Starten
            </button>
            {angemeldet && (
              <details className="daten">
                <summary>Bestenliste</summary>
                {liste.length === 0 && <p>Noch kein Ergebnis. Hol dir den ersten Platz.</p>}
                <ol className="rang">
                  {liste.map((z) => (
                    <li key={z.name} className={z.ich ? "ich" : undefined} style={{ "--anteil": 1 } as React.CSSProperties}>
                      <span>{z.platz}</span>
                      <strong>{z.name}</strong>
                      <strong>{wertText(art, z.wert)}</strong>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </section>
        )
      })}
    </>
  )
}
