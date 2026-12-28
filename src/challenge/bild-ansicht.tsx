import { useEffect, useState } from "react"
import { teileDatei } from "../zaehlen/teilen"
import { erstelleBild, GROESSE } from "./bild"
import type { Format, Inhalt } from "./bild"

const FORMATE: [Format, string][] = [
  ["story", "Story"],
  ["quadrat", "Quadrat"],
]

export function BildTeilen({ inhalt, onZurueck }: { inhalt: Inhalt; onZurueck: () => void }) {
  const [format, setFormat] = useState<Format>("story")
  // Das Bild ist schon fertig, bevor jemand auf „Teilen“ tippt: Sonst öffnet das iPhone das Menü nicht.
  const [bild, setBild] = useState<{ datei: File; url: string } | null>(null)
  const [meldung, setMeldung] = useState("")
  const { titel, text, stufe, voll } = inhalt

  useEffect(() => {
    let url = ""
    let aktuell = true
    setBild(null)
    setMeldung("")
    erstelleBild(format, { titel, text, stufe, voll }).then(
      (datei) => {
        if (!aktuell) return
        url = URL.createObjectURL(datei)
        setBild({ datei, url })
      },
      () => aktuell && setMeldung("Das Bild ließ sich nicht erstellen. Mach stattdessen einen Screenshot.")
    )
    return () => {
      aktuell = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [format, titel, text, stufe, voll])

  const [b, h] = GROESSE[format]
  return (
    <main className="blatt teilen">
      <h1>Bild teilen</h1>
      <div className="umschalter">
        {FORMATE.map(([f, name]) => (
          <button key={f} aria-pressed={f === format} onClick={() => setFormat(f)}>
            {name}
          </button>
        ))}
      </div>
      <div className="vorschau">{bild && <img src={bild.url} width={b} height={h} alt={`${titel}. ${text}.`} />}</div>
      {meldung && <p role="status">{meldung}</p>}
      <div className="unten">
        <button
          className="haupt"
          disabled={!bild}
          onClick={async () => {
            if (bild && (await teileDatei(bild.datei)) === "gespeichert") setMeldung("Das Bild liegt jetzt in deinen Downloads.")
          }}
        >
          Teilen
        </button>
        <button className="neben" onClick={onZurueck}>
          Zurück
        </button>
      </div>
    </main>
  )
}
