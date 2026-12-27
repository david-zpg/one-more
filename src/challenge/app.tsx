import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react"
import type { Frame } from "../features/rep-counter/domain/types"
import { TestdatenTeilen } from "../zaehlen/testdaten"
import { erstelleTon } from "../zaehlen/ton"
import type { Ton } from "../zaehlen/ton"
import { Position, Zaehlen } from "../zaehlen/zaehl-seite"
import { Heute } from "./heute"
import { Jahr } from "./jahr"
import { Rangliste } from "./rangliste"
import { beispiel, datumBerlin, lade, lage, plusEins } from "./tage"

const SPEICHER = "liegestuetze-365"
/** Etwa fünf Minuten; danach wird nichts mehr für die Testdaten gemerkt. */
const MAX_BILDER = 6000

/** Nur im Testserver: ?beispiel zeigt Tag 23, ohne etwas zu speichern. */
const BEISPIEL = import.meta.env.DEV && new URLSearchParams(location.search).has("beispiel")
/** Testwerkzeug; fehlt in der fertigen App. */
const Aufnahme = import.meta.env.DEV ? lazy(() => import("../zaehlen/aufnahme")) : null

function anfang() {
  if (BEISPIEL) return beispiel(datumBerlin())
  try {
    return lade(localStorage.getItem(SPEICHER))
  } catch {
    return lade(null)
  }
}

const REITER = ["Heute", "Rangliste", "Mein Jahr"] as const
type Reiter = (typeof REITER)[number]

export function App() {
  const [stand, setStand] = useState(anfang)
  const [heute, setHeute] = useState(() => datumBerlin())
  const [reiter, setReiter] = useState<Reiter>("Heute")
  const [aufbau, setAufbau] = useState(false)
  const [satz, setSatz] = useState<{ ton: Ton; vorher: number; ziel: number | null } | null>(null)
  const [ergebnis, setErgebnis] = useState<number | null>(null)
  const frames = useRef<Frame[]>([])

  useEffect(() => {
    if (BEISPIEL) return
    try {
      if (stand.start) localStorage.setItem(SPEICHER, JSON.stringify(stand))
    } catch {
      // Speicher gesperrt (privater Modus): Stand gilt nur bis zum Schließen.
    }
  }, [stand])

  // Nach Mitternacht oder beim Zurückkommen in die App den Tag neu bestimmen.
  useEffect(() => {
    const pruefe = () => setHeute(datumBerlin())
    const uhr = setInterval(pruefe, 30_000)
    document.addEventListener("visibilitychange", pruefe)
    return () => {
      clearInterval(uhr)
      document.removeEventListener("visibilitychange", pruefe)
    }
  }, [])

  const merken = useCallback((f: Frame) => {
    if (frames.current.length < MAX_BILDER) frames.current.push(f)
  }, [])
  const onRep = useCallback(() => setStand((s) => plusEins(s, datumBerlin())), [])

  const l = lage(stand, heute)

  const starten = () => {
    frames.current = []
    setAufbau(false)
    setErgebnis(null)
    setSatz({
      ton: erstelleTon(),
      vorher: l.phase === "laeuft" ? l.heute : 0,
      ziel: l.phase === "laeuft" ? l.tag : null,
    })
  }

  if (satz)
    return (
      <Zaehlen
        ton={satz.ton}
        vorher={satz.vorher}
        ziel={satz.ziel}
        onFrame={merken}
        onRep={onRep}
        onFertig={(anzahl) => {
          satz.ton.close()
          setSatz(null)
          setErgebnis(anzahl)
        }}
      />
    )

  if (aufbau)
    return (
      <main className="blatt">
        <h1>Stell dein Handy schräg vor dich</h1>
        <Position />
        <p>
          Etwa 2 m Abstand, hochkant und angelehnt. Dein ganzer Körper muss im Bild sein, auch die
          Beine.
        </p>
        <p className="leise">Das Kamerabild bleibt auf deinem Handy.</p>
        <div className="unten">
          <button className="haupt" onClick={starten}>
            Kamera starten
          </button>
          <button className="neben" onClick={() => setAufbau(false)}>
            Zurück
          </button>
        </div>
      </main>
    )

  if (ergebnis !== null)
    return (
      <main className="blatt">
        <h1>
          {ergebnis === 0
            ? "In diesem Satz wurde nichts gezählt"
            : `${ergebnis} ${ergebnis === 1 ? "Liegestütz" : "Liegestütze"} in diesem Satz`}
        </h1>
        {l.phase === "vorher" && <p>Das war zum Üben. Gezählt wird ab dem 1. Januar.</p>}
        {frames.current.length > 0 && (
          <TestdatenTeilen frames={frames.current} gezaehlt={ergebnis} />
        )}
        {Aufnahme && frames.current.length > 0 && (
          <Suspense>
            <Aufnahme frames={frames.current} gezaehlt={ergebnis} />
          </Suspense>
        )}
        <div className="unten">
          <button className="haupt" onClick={() => setErgebnis(null)}>
            Weiter
          </button>
          <button className="neben" onClick={starten}>
            Noch ein Satz
          </button>
        </div>
      </main>
    )

  return (
    <div className="app">
      {reiter === "Heute" && <Heute lage={l} onZaehlen={() => setAufbau(true)} />}
      {reiter === "Rangliste" && <Rangliste />}
      {reiter === "Mein Jahr" && <Jahr lage={l} />}
      <nav>
        {REITER.map((r) => (
          <button key={r} aria-current={r === reiter ? "page" : undefined} onClick={() => setReiter(r)}>
            {r}
          </button>
        ))}
      </nav>
    </div>
  )
}
