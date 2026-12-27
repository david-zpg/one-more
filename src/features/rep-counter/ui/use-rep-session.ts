import { useCallback, useEffect, useRef, useState } from "react"
import type { Delegate, EngineEvent, ExerciseId, Frame, Landmark, Snapshot, WarnCode } from "../domain/types"
import type { PerfSample } from "../application/perf-tracker"
import type { RepSession } from "../application/rep-session"

export type SessionStatus = "idle" | "loading" | "running" | "error" | "ended"

const EMPTY_SNAPSHOT: Snapshot = { state: "IDLE", count: 0, angle: null, lastRepAt: null }

export type UseRepSessionOptions = {
  exercise: ExerciseId
  enabled: boolean
  /** Force a compute backend; default tries GPU first. */
  delegate?: Delegate
  /** Jedes ausgewertete Bild; muss über Renderings hinweg gleich bleiben. */
  onFrame?: (frame: Frame) => void
}

/** Owns the session lifecycle for a video element. Heavy modules are imported lazily so prerender never loads them. */
export function useRepSession({ exercise, enabled, delegate, onFrame }: UseRepSessionOptions) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const sessionRef = useRef<RepSession | null>(null)
  const [status, setStatus] = useState<SessionStatus>("idle")
  const [error, setError] = useState<unknown>(null)
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT)
  const [landmarks, setLandmarks] = useState<Landmark[] | null>(null)
  const [perf, setPerf] = useState<PerfSample | null>(null)
  const [lastEvents, setLastEvents] = useState<EngineEvent[]>([])
  const [grund, setGrund] = useState<WarnCode | null>(null)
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

    import("../infrastructure/create-session")
      .then(({ createSession }) =>
        createSession({
          video,
          exercise,
          delegate,
          listeners: {
            onFrame: ({ frame, landmarks: next, events, snapshot: nextSnapshot }) => {
              onFrame?.(frame)
              setLandmarks(next)
              setSnapshot(nextSnapshot)
              if (events.length) setLastEvents(events)
              for (const e of events)
                if (e.type === "warning" && e.code !== "no_pose") setGrund(e.code)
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
  }, [enabled, exercise, delegate, generation, onFrame])

  return {
    videoRef,
    status,
    error,
    snapshot,
    landmarks,
    perf,
    lastEvents,
    grund,
    restart,
    getLandmarks,
    markRender,
  }
}
