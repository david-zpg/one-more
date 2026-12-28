import { level } from "./abzeichen"
import type { Abzeichen } from "./abzeichen"

const zahl = (n: number) => n.toLocaleString("de-DE")

/** Alle erreichten Abzeichen und je Reihe das nächste. */
export function AbzeichenListe({ alle }: { alle: Abzeichen[] }) {
  const gesehen = new Set<string>()
  const sichtbar = alle.filter((a) => {
    if (a.ist >= a.ziel) return true
    const reihe = a.id.replace(/\d+$/, "")
    return !gesehen.has(reihe) && gesehen.add(reihe)
  })
  return (
    <section className="abzeichen">
      <h2>
        Abzeichen, {alle.filter((a) => a.ist >= a.ziel).length} von {alle.length}
      </h2>
      <ul>
        {sichtbar.map((a) => (
          <li key={a.id} className={a.ist >= a.ziel ? "ja" : undefined} style={{ "--anteil": a.ist / a.ziel } as React.CSSProperties}>
            <strong>{a.name}</strong>
            <small>{a.ist >= a.ziel ? "geschafft" : a.ziel === 1 ? "noch offen" : `${zahl(a.ist)} von ${zahl(a.ziel)}`}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function LevelStand({ gesamt }: { gesamt: number }) {
  const l = level(gesamt)
  return (
    <section className="ziel">
      <p>
        <strong>
          Level {l.nr}, {l.name}
        </strong>
        {l.bis !== null && <span>noch {zahl(l.bis - gesamt)}</span>}
      </p>
      <div>
        <b style={{ width: `${l.bis === null ? 100 : ((gesamt - l.von) / (l.bis - l.von)) * 100}%` }} />
      </div>
    </section>
  )
}
