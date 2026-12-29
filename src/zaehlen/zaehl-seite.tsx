import { useEffect, useRef, useState } from "react"
import { lauf, wertText } from "../challenge/challenges"
import type { Art, Lauf } from "../challenge/challenges"
import type { Frame } from "../features/rep-counter/domain/types"
import { SkeletonOverlay } from "../features/rep-counter/ui/skeleton-overlay"
import { useRepSession } from "../features/rep-counter/ui/use-rep-session"
import { haltWach, weiterNachPause } from "./geraet"
import { uhr } from "./satz"
import { kameraSchritte } from "./hilfe"
import { ZaehlTipps } from "./hilfe-ansicht"
import { hinweis, istGesperrt, kameraFehler } from "./texte"
import type { Ton } from "./ton"

/** Schultern, Ellenbogen, Handgelenke. */
const ARME = [11, 12, 13, 14, 15, 16]

function uhrText(art: Art, l: Lauf, seit: number | null) {
  if (seit === null) return "Zeit läuft ab dem ersten Liegestütz"
  if (art === "minute") return `Noch ${Math.max(0, Math.ceil(60 - seit / 1000))} Sekunden`
  if (art === "pausenlos") return l.fertig ? "Schluss" : "Nicht aufhören"
  return wertText(art, Math.floor(seit / 100))
}

type ZaehlenProps = {
  ton: Ton
  onFrame?: (frame: Frame) => void
  /** Wird bei jedem gezählten Liegestütz aufgerufen. */
  onRep: () => void
  /** Heute vor diesem Satz schon geschafft. */
  vorher: number
  /** Tagesziel; null beim Üben vor dem Start. */
  ziel: number | null
  /** Gesetzt, wenn der Satz eine Challenge ist. */
  art: Art | null
  /** Der wievielte Satz heute das ist. */
  nr: number
  /** Date.now() am Ende des letzten Satzes. */
  pause: number | null
  /** anzahl ist null, wenn die Kamera gar nicht erst startete; wert ist das Ergebnis der Challenge; reps sind die Zeitpunkte. */
  onFertig: (anzahl: number | null, wert: number | null, reps: number[]) => void
}

export function Zaehlen({ ton, onFrame, onRep, vorher, ziel, art, nr, pause, onFertig }: ZaehlenProps) {
  const { videoRef, status, error, snapshot, grund, geladen, restart, perf, getLandmarks, markRender } = useRepSession({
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

  const reps = useRef<number[]>([])
  const gezaehlt = useRef(0)
  // In einer Challenge zählt nur dieser Satz, sonst der ganze Tag.
  const summe = art ? count : vorher + count
  useEffect(() => {
    if (count > gezaehlt.current) ton.rep(summe)
    for (; gezaehlt.current < count; gezaehlt.current++) {
      reps.current.push(performance.now())
      onRep()
    }
  }, [count, summe, ton, onRep])

  // Challenge: Uhr weiterstellen und am Ende von selbst aufhören.
  const [jetzt, setJetzt] = useState(() => performance.now())
  const start = reps.current[0] ?? null
  const stand = art && lauf(art, start, reps.current, Math.max(jetzt, start ?? 0))
  const fertigJetzt = useRef(onFertig)
  fertigJetzt.current = onFertig
  useEffect(() => {
    if (!art) {
      const takt = setInterval(() => setJetzt(performance.now()), 500)
      return () => clearInterval(takt)
    }
    const wecker = setInterval(() => {
      const t = performance.now()
      setJetzt(t)
      const l = lauf(art, reps.current[0] ?? null, reps.current, t)
      if (!l.fertig) return
      clearInterval(wecker)
      ton.ende()
      fertigJetzt.current(gezaehlt.current, l.wert, reps.current)
    }, 100)
    return () => clearInterval(wecker)
  }, [art, ton])

  useEffect(() => {
    const wach = haltWach()
    const stop = videoRef.current ? weiterNachPause(videoRef.current) : () => {}
    return () => {
      stop()
      void wach.then((frei) => frei())
    }
  }, [videoRef])

  const [hilfe, setHilfe] = useState(false)
  const video = videoRef.current
  const noch = ziel === null || art ? null : Math.max(0, ziel - summe)
  const anteil = stand
    ? art === "pausenlos" && start !== null
      ? 1 - stand.anteil
      : stand.anteil
    : ziel === null
      ? null
      : Math.min(1, summe / ziel)
  return (
    <main className={status === "error" ? "zaehlen gestoppt" : "zaehlen"}>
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
        {status === "running" && count === 0 && !hilfe && (
          <button className="hilfe-knopf" onClick={() => setHilfe(true)}>
            Es zählt nicht?
          </button>
        )}
        {hilfe && count === 0 && (
          <div className="hilfe-blatt">
            <ZaehlTipps />
            <button onClick={() => setHilfe(false)}>Schließen</button>
          </div>
        )}
      </div>
      <div className="stand">
        {anteil !== null && status !== "error" && (
          <div className="fuellung" style={{ "--anteil": anteil } as React.CSSProperties} />
        )}
        {status === "error" ? (
          <div className="kamerafehler">
            <p role="alert">{kameraFehler(error)}</p>
            {istGesperrt(error) && (
              <ol className="schritte">
                {kameraSchritte(navigator.userAgent).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            )}
          </div>
        ) : (
          <>
            {!art && (
              <p className="satz-info">
                <span>Satz {nr}</span>
                {start !== null ? <span>{uhr(jetzt - start)}</span> : pause !== null && <span>Pause {uhr(Date.now() - pause)}</span>}
              </p>
            )}
            <output
              key={count}
              className="zahl"
              style={{ "--stellen": String(summe).length } as React.CSSProperties}
              aria-label={ziel === null || art ? "Gezählte Liegestütze" : "Heute geschaffte Liegestütze"}
            >
              {summe}
            </output>
            {noch !== null && <p className="noch">{noch > 0 ? `Noch ${noch}` : "Stufe geschafft!"}</p>}
            {art && stand && (
              <p className="noch">{uhrText(art, stand, start === null ? null : Math.max(0, jetzt - start))}</p>
            )}
            <p className="hinweis" role="status">
              {hinweis(status, state, grund, geladen)}
            </p>
          </>
        )}
        {status === "error" && <button onClick={restart}>Noch mal versuchen</button>}
        <button onClick={() => onFertig(status === "error" ? null : count, stand?.wert ?? null, reps.current)}>{status === "error" ? "Zurück" : "Fertig"}</button>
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
