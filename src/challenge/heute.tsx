import { TAGE } from "./tage"
import type { Lage } from "./tage"

function texte(l: Lage): [string, string] {
  if (l.phase === "vorher")
    return [
      l.nochTage === 1 ? "Morgen geht es los" : `Noch ${l.nochTage} Tage bis zum Start`,
      "Am 1. Januar beginnt Stufe 1. Üben kannst du schon jetzt.",
    ]
  if (l.phase === "vorbei")
    return ["Du bist oben angekommen", `${l.gesamt.toLocaleString("de")} Liegestütze in einem Jahr.`]
  if (l.noch === 0)
    return [
      `Stufe ${l.tag} geschafft`,
      l.tag === TAGE ? "Das war die letzte Stufe." : `Morgen warten ${l.tag + 1} auf dich.`,
    ]
  return [
    `Noch ${l.noch} bis zur Stufe ${l.tag}`,
    l.heute > 0
      ? `${l.heute} hast du heute schon geschafft.`
      : l.serie > 1
        ? `${l.serie} Tage in Folge geschafft.`
        : "Du kannst sie auf mehrere Sätze verteilen.",
  ]
}

export function Heute({ lage: l, zuruf, onZaehlen }: { lage: Lage; zuruf: string; onZaehlen: () => void }) {
  const [titel, text] = texte(l)
  return (
    <main className="heute">
      <h1>{titel}</h1>
      <p>{text}</p>
      {zuruf && <p className="zuruf">{zuruf}</p>}
      <Treppe lage={l} />
      <button className="haupt" onClick={onZaehlen}>
        {l.phase !== "laeuft" ? "Mit Kamera üben" : l.noch === 0 ? "Weiter zählen" : "Mit Kamera zählen"}
      </button>
    </main>
  )
}

/**
 * Sechs Stufen zurück, sechs voraus. Der Abstand der Stufen ist immer gleich: Maßstabsgetreu wären
 * sie im Sommer nicht mehr zu erkennen.
 */
function Treppe({ lage: l }: { lage: Lage }) {
  const mitte = l.phase === "vorher" ? 1 : l.tag
  return (
    <div className="treppe" aria-hidden="true">
      {Array.from({ length: 13 }, (_, i) => {
        const tag = mitte - 6 + i
        if (tag < 1 || tag > TAGE) return <i key={i} className="leer" />
        const stil = { height: `${58 + (i - 6) * 4.5}%` }
        if (i === 6)
          return (
            <i key={i} className="jetzt" style={stil}>
              <span>{tag}</span>
              {/* Die Zahl steht doppelt da, damit sie auf beiden Flächen lesbar ist. */}
              {l.phase !== "vorher" && (
                <b style={{ height: `${Math.min(1, l.heute / l.tag) * 100}%` }}>
                  <span>{tag}</span>
                </b>
              )}
            </i>
          )
        const art = i > 6 ? "kommt" : l.phase !== "vorher" && l.geschafft[tag - 1] ? "ja" : "nein"
        return <i key={i} className={art} style={stil} />
      })}
    </div>
  )
}
