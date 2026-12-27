import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react"
import type { Frame } from "../features/rep-counter/domain/types"
import { SkeletonOverlay } from "../features/rep-counter/ui/skeleton-overlay"
import { useRepSession } from "../features/rep-counter/ui/use-rep-session"
import { haltWach, weiterNachPause } from "./geraet"
import { hinweis, kameraFehler } from "./texte"
import { TestdatenTeilen } from "./testdaten"
import { erstelleTon } from "./ton"
import type { Ton } from "./ton"

/** Etwa fünf Minuten; danach wird nichts mehr für die Testdaten gemerkt. */
const MAX_BILDER = 6000

/** Testwerkzeug; fehlt in der fertigen App. */
const Aufnahme = import.meta.env.DEV ? lazy(() => import("./aufnahme")) : null

/** Schultern, Ellenbogen, Handgelenke. */
const ARME = [11, 12, 13, 14, 15, 16]

export function ZaehlSeite() {
  const [ton, setTon] = useState<Ton | null>(null)
  const [ergebnis, setErgebnis] = useState<number | null>(null)
  const [satz, setSatz] = useState(0)
  const frames = useRef<Frame[]>([])
  const merken = useCallback((f: Frame) => {
    if (frames.current.length < MAX_BILDER) frames.current.push(f)
  }, [])

  if (ton)
    return (
      <Zaehlen
        ton={ton}
        onFrame={merken}
        onFertig={(anzahl) => {
          ton.close()
          setTon(null)
          setErgebnis(anzahl)
          setSatz((n) => n + 1)
        }}
      />
    )
  return (
    <main className="start">
      {ergebnis === null ? (
        <h1>Liegestütze zählen</h1>
      ) : (
        <h1>
          <span className="ergebnis">{ergebnis}</span>
          {ergebnis === 1 ? "Liegestütz geschafft" : "Liegestütze geschafft"}
        </h1>
      )}
      {Aufnahme && ergebnis !== null && frames.current.length > 0 && (
        <Suspense>
          <Aufnahme key={satz} frames={frames.current} gezaehlt={ergebnis} />
        </Suspense>
      )}
      {ergebnis !== null && frames.current.length > 0 && (
        <TestdatenTeilen key={`t${satz}`} frames={frames.current} gezaehlt={ergebnis} />
      )}
      <Position />
      <p>
        Stell das Handy schräg vor dich, etwa 2 m entfernt. Dein ganzer Körper muss im Bild sein.
      </p>
      <button
        onClick={() => {
          frames.current = []
          setTon(erstelleTon())
        }}
      >
        {ergebnis === null ? "Kamera starten" : "Noch ein Satz"}
      </button>
      <p className="klein">Das Kamerabild bleibt auf deinem Handy.</p>
    </main>
  )
}

type ZaehlenProps = {
  ton: Ton
  onFrame?: (frame: Frame) => void
  onFertig: (anzahl: number) => void
}

function Zaehlen({ ton, onFrame, onFertig }: ZaehlenProps) {
  const { videoRef, status, error, snapshot, grund, perf, getLandmarks, markRender } = useRepSession({
    enabled: true,
    onFrame,
  })
  const { count, state } = snapshot

  // Nur im Testserver: meldet alle 2 s, ob Kamera und Erkennung laufen.
  const lage = useRef<unknown>(null)
  lage.current = { status, state, count, grund, perf, fehler: error ? String(error) : null }
  useEffect(() => {
    if (!import.meta.env.DEV || !videoRef.current) return
    const video = videoRef.current
    let stop = () => {}
    let beendet = false
    void import("./diagnose").then(({ starteDiagnose }) => {
      if (!beendet) stop = starteDiagnose(video, () => lage.current)
    })
    return () => {
      beendet = true
      stop()
    }
  }, [videoRef])

  const gezaehlt = useRef(0)
  useEffect(() => {
    if (count > gezaehlt.current) ton.rep()
    gezaehlt.current = count
  }, [count, ton])

  useEffect(() => {
    const wach = haltWach()
    const stop = videoRef.current ? weiterNachPause(videoRef.current) : () => {}
    return () => {
      stop()
      void wach.then((frei) => frei())
    }
  }, [videoRef])

  const video = videoRef.current
  return (
    <main className="zaehlen">
      <div className="buehne">
        <div className="spiegel">
          <video ref={videoRef} playsInline muted />
          <SkeletonOverlay
            getLandmarks={getLandmarks}
            onRender={markRender}
            width={video?.videoWidth || 640}
            height={video?.videoHeight || 480}
            highlight={ARME}
            active={status === "running"}
          />
        </div>
      </div>
      <div className="stand">
        {status === "error" ? (
          <p role="alert">{kameraFehler(error)}</p>
        ) : (
          <>
            <output
              key={count}
              className={count > 0 ? "zahl neu" : "zahl"}
              style={{ "--stellen": String(count).length } as React.CSSProperties}
              aria-label="Gezählte Liegestütze"
            >
              {count}
            </output>
            <p className="hinweis" role="status">
              {hinweis(status, state, grund)}
            </p>
          </>
        )}
        <button onClick={() => onFertig(count)}>{status === "error" ? "Zurück" : "Fertig"}</button>
      </div>
    </main>
  )
}

/** Skizze: Person seitlich zum aufgestellten Handy. */
function Position() {
  return (
    <svg viewBox="0 0 320 170" className="skizze" role="img" aria-label="Von oben: Du liegst quer vor dem Handy, Abstand etwa 2 Meter">
      <g fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round">
        <circle cx="66" cy="38" r="12" fill="currentColor" stroke="none" />
        <path d="M92 38H176M176 32H252M176 44H252M96 32V14M96 44V62" />
      </g>
      <g className="akzent" fill="none" strokeWidth="3" strokeLinecap="round">
        <path d="M160 72V126M154 79l6-7 6 7M154 119l6 7 6-7" />
      </g>
      <rect className="akzent-flaeche" x="138" y="136" width="44" height="8" rx="3" />
      <text x="174" y="104">2 m</text>
      <text x="192" y="146">Handy</text>
    </svg>
  )
}
