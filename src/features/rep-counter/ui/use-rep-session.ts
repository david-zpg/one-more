import { useCallback, useEffect, useRef, useState } from "react"
import type { Delegate, EngineEvent, Frame, Landmark, Snapshot, WarnCode } from "../domain/types"
import type { PerfSample } from "../application/perf-tracker"
import type { RepSession } from "../application/rep-session"

export type SessionStatus = "idle" | "loading" | "running" | "error" | "ended"

const EMPTY_SNAPSHOT: Snapshot = { state: "IDLE", count: 0, angle: null, lastRepAt: null }

export type UseRepSessionOptions = {
  enabled: boolean
  /** Force a compute backend; default tries GPU first. */
  delegate?: Delegate
  /** Jedes ausgewertete Bild; muss über Renderings hinweg gleich bleiben. */
  onFrame?: (frame: Frame) => void
}

/** Owns the session lifecycle for a video element. Heavy modules are imported lazily so prerender never loads them. */
export function useRepSession({ enabled, delegate, onFrame }: UseRepSessionOptions) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const sessionRef = useRef<RepSession | null>(null)
  const [status, setStatus] = useState<SessionStatus>("idle")
  const [error, setError] = useState<unknown>(null)
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT)
  const [landmarks, setLandmarks] = useState<Landmark[] | null>(null)
  const [perf, setPerf] = useState<PerfSample | null>(null)
  const [lastEvents, setLastEvents] = useState<EngineEvent[]>([])
  const [grund, setGrund] = useState<WarnCode | null>(null)
  const [geladen, setGeladen] = useState<number | null>(null)
  const [generation, setGeneration] = useState(0)

  const restart = useCallback(() => setGeneration((n) => n + 1), [])
  const getLandmarks = useCallback(() => sessionRef.current?.latestLandmarks() ?? null, [])
  const markRender = useCallback((at: number) => sessionRef.current?.markRender(at), [])

  useEffect(() => {
    const video = videoRef.current
    if (!enabled || !video) return
    let cancelled = false
    let dispose: (() => void) | null = null

    setStatus("loading")
    setError(null)
    setSnapshot(EMPTY_SNAPSHOT)
    setLandmarks(null)
    setPerf(null)
    setGrund(null)
    setGeladen(null)

    import("../infrastructure/create-session")
      .then(({ createSession }) =>
        createSession({
          video,
          delegate,
          // Ganze Prozent reichen, sonst zeichnet die Seite hundertfach neu.
          onLaden: (anteil) => !cancelled && setGeladen(Math.floor(anteil * 100) / 100),
          listeners: {
            onFrame: ({ frame, landmarks: next, events, snapshot: nextSnapshot }) => {
              onFrame?.(frame)
              setLandmarks(next)
              setSnapshot(nextSnapshot)
              if (events.length) setLastEvents(events)
              for (const e of events) {
                if (e.type === "warning" && e.code !== "no_pose") setGrund(e.code)
                if (e.type === "rep") setGrund(null)
              }
            },
            onPerf: setPerf,
            onEnded: () => setStatus("ended"),
          },
        })
      )
      .then((created) => {
        if (cancelled) {
          created.dispose()
          return
        }
        sessionRef.current = created.session
        dispose = created.dispose
        setStatus("running")
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setStatus("error")
        setError(e)
      })

    return () => {
      cancelled = true
      sessionRef.current = null
      dispose?.()
    }
  }, [enabled, delegate, generation, onFrame])

  return {
    videoRef,
    status,
    error,
    snapshot,
    landmarks,
    perf,
    lastEvents,
    grund,
    geladen,
    restart,
    getLandmarks,
    markRender,
  }
}
