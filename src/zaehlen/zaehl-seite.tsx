import { useEffect, useRef } from "react"
import type { Frame } from "../features/rep-counter/domain/types"
import { SkeletonOverlay } from "../features/rep-counter/ui/skeleton-overlay"
import { useRepSession } from "../features/rep-counter/ui/use-rep-session"
import { haltWach, weiterNachPause } from "./geraet"
import { hinweis, kameraFehler } from "./texte"
import type { Ton } from "./ton"

/** Schultern, Ellenbogen, Handgelenke. */
const ARME = [11, 12, 13, 14, 15, 16]

type ZaehlenProps = {
  ton: Ton
  onFrame?: (frame: Frame) => void
  /** Wird bei jedem gezählten Liegestütz aufgerufen. */
  onRep: () => void
  /** Heute vor diesem Satz schon geschafft. */
  vorher: number
  /** Tagesziel; null beim Üben vor dem Start. */
  ziel: number | null
  /** null, wenn die Kamera gar nicht erst startete. */
  onFertig: (anzahl: number | null) => void
}

export function Zaehlen({ ton, onFrame, onRep, vorher, ziel, onFertig }: ZaehlenProps) {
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
    for (; gezaehlt.current < count; gezaehlt.current++) onRep()
  }, [count, ton, onRep])

  useEffect(() => {
    const wach = haltWach()
    const stop = videoRef.current ? weiterNachPause(videoRef.current) : () => {}
    return () => {
      stop()
      void wach.then((frei) => frei())
    }
  }, [videoRef])

  const video = videoRef.current
  const summe = vorher + count
  const noch = ziel === null ? null : Math.max(0, ziel - summe)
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
        {ziel !== null && (
          <div className="fuellung" style={{ height: `${Math.min(1, summe / ziel) * 100}%` }} />
        )}
        {status === "error" ? (
          <p role="alert">{kameraFehler(error)}</p>
        ) : (
          <>
            <output
              key={count}
              className="zahl"
              style={{ "--stellen": String(summe).length } as React.CSSProperties}
              aria-label={ziel === null ? "Gezählte Liegestütze" : "Heute geschaffte Liegestütze"}
            >
              {summe}
            </output>
            {noch !== null && <p className="noch">{noch > 0 ? `Noch ${noch}` : "Stufe geschafft!"}</p>}
            <p className="hinweis" role="status">
              {hinweis(status, state, snapshot.legsHidden ? "legs" : grund === "legs" ? null : grund)}
            </p>
          </>
        )}
        <button onClick={() => onFertig(status === "error" ? null : count)}>{status === "error" ? "Zurück" : "Fertig"}</button>
      </div>
    </main>
  )
}

/** Skizze: Person seitlich zum aufgestellten Handy. */
export function Position() {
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
