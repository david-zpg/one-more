import { CHALLENGES, platzierteBeste, wertText } from "./challenges"
import type { Art, Best, BestZeile } from "./challenges"

type Props = { best: Best; zeilen: BestZeile[]; angemeldet: boolean; onStart: (art: Art) => void }

export function Challenges({ best, zeilen, angemeldet, onStart }: Props) {
  return (
    <main className="seite">
      <h1>Challenges</h1>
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
    </main>
  )
}
