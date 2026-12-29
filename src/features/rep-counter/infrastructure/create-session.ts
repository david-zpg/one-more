import { PushupEngine } from "../domain/pushup-engine"
import type { Delegate } from "../domain/types"
import { RepSession } from "../application/rep-session"
import type { SessionListeners } from "../application/rep-session"
import { createBrowserScheduler } from "./browser-frame-scheduler"
import { createCameraSource } from "./camera-source"
import { createMediaPipeDetector } from "./mediapipe-pose-detector"

export type CreateSessionOptions = {
  video: HTMLVideoElement
  /** Force a compute backend; default tries GPU first. */
  delegate?: Delegate
  listeners: SessionListeners
  /** Anteil der geladenen Dateien, 0 bis 1. */
  onLaden?: (anteil: number) => void
}

export type CreatedSession = { session: RepSession; dispose: () => void }

/** Wire detector, source, scheduler and engine into a started session. `dispose` releases everything. */
export async function createSession({
  video,
  delegate,
  listeners,
  onLaden,
}: CreateSessionOptions): Promise<CreatedSession> {
  const detector = await createMediaPipeDetector(delegate, onLaden)
  let source
  try {
    source = await createCameraSource(video)
  } catch (error) {
    detector.close()
    throw error
  }
  // First inference compiles shaders (~2 s on GPU). Do it on the still first frame so playback starts warm.
  detector.detect(video, performance.now())
  const session = new RepSession(
    {
      source,
      detector,
      scheduler: createBrowserScheduler(video),
      engine: new PushupEngine(),
    },
    listeners
  )
  await source.start()
  session.start()
  return {
    session,
    dispose: () => {
      session.stop()
      source.stop()
      detector.close()
    },
  }
}
