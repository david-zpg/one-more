import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision"
import { lade } from "./lade"
import type { Landmark } from "../domain/types"
import type { Delegate, PoseDetector, VideoFrameLike } from "../application/ports"

const WASM_ROOT = `${import.meta.env.BASE_URL}wasm`
const MODEL_PATH = `${import.meta.env.BASE_URL}models/pose_landmarker_lite.task`
const CONFIDENCE = 0.5
/** Ausgepackte Größen in Bytes, nur für die Ladeanzeige. */
const WASM_GROESSE = 13_793_926
const MODELL_GROESSE = 5_777_746

type Fileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>

async function build(vision: Fileset, modell: Uint8Array, delegate: Delegate): Promise<PoseLandmarker> {
  return PoseLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetBuffer: modell, delegate },
    runningMode: "VIDEO",
    numPoses: 1,
    minPoseDetectionConfidence: CONFIDENCE,
    minPosePresenceConfidence: CONFIDENCE,
    minTrackingConfidence: CONFIDENCE,
  })
}

class MediaPipePoseDetector implements PoseDetector {
  constructor(
    private readonly landmarker: PoseLandmarker,
    readonly delegate: Delegate
  ) {}

  detect = (input: VideoFrameLike, timestampMs: number): Landmark[] | null => {
    const result = this.landmarker.detectForVideo(input as HTMLVideoElement, timestampMs)
    const pose = result.landmarks.at(0)
    if (!pose) return null
    return pose.map((l) => ({ x: l.x, y: l.y, z: l.z, visibility: l.visibility }))
  }

  close = (): void => {
    this.landmarker.close()
  }
}

/** GPU first (unless CPU is requested); on any failure fall back to CPU and report which delegate is active. */
export async function createMediaPipeDetector(
  preferred: Delegate = "GPU",
  onLaden: (anteil: number) => void = () => {}
): Promise<PoseDetector> {
  const vision = await FilesetResolver.forVisionTasks(WASM_ROOT)
  // Die WASM-Datei holt sich MediaPipe gleich selbst noch mal, dann aber aus dem Zwischenspeicher.
  const [, modell] = await lade([[vision.wasmBinaryPath, WASM_GROESSE], [MODEL_PATH, MODELL_GROESSE]], onLaden)
  if (preferred === "CPU") return new MediaPipePoseDetector(await build(vision, modell, "CPU"), "CPU")
  try {
    return new MediaPipePoseDetector(await build(vision, modell, "GPU"), "GPU")
  } catch (gpuError) {
    console.warn("[repstate] GPU delegate failed, falling back to CPU", gpuError)
    return new MediaPipePoseDetector(await build(vision, modell, "CPU"), "CPU")
  }
}
