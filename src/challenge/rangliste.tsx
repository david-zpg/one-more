import { useState } from "react"

/** Platzhalter, bis Spitznamen und Online-Speicher gebaut sind. */
const BEISPIELE = {
  "Start 1. Januar": [
    ["Eisenbert", 23, 1],
    ["Frau Planke", 23, 1],
    ["Du", 22, 3],
    ["Kniefrei", 19, 4],
    ["Montagsheld", 12, 5],
  ],
  "Später dabei": [
    ["Nachzügler", 9, 1],
    ["Sofasprung", 6, 2],
  ],
} as const
type Liste = keyof typeof BEISPIELE

export function Rangliste() {
  const [liste, setListe] = useState<Liste>("Start 1. Januar")
  return (
    <main className="seite">
      <h1>Tage in Folge</h1>
      <p>Beispiel mit erfundenen Namen. Die echte Rangliste folgt noch.</p>
      <div className="umschalter">
        {(Object.keys(BEISPIELE) as Liste[]).map((l) => (
          <button key={l} aria-pressed={l === liste} onClick={() => setListe(l)}>
            {l}
          </button>
        ))}
      </div>
      <ol className="rang">
        {BEISPIELE[liste].map(([name, serie, platz]) => (
          <li
            key={name}
            className={name === "Du" ? "ich" : undefined}
            style={{ "--anteil": serie / BEISPIELE[liste][0][1] } as React.CSSProperties}
          >
            <span>{platz}</span>
            <strong>{name}</strong>
            <strong>{serie}</strong>
          </li>
        ))}
      </ol>
    </main>
  )
}
