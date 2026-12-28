import { angleDeg } from "./angles"
import { POSE_LANDMARK_COUNT } from "./types"
import type { Counter, EngineEvent, Frame, Snapshot, State, WarnCode } from "./types"

/** Warum ein Bild nicht gewertet wird. */
type Rejection = Exclude<WarnCode, "no_pose" | "knees">

type Pose = {
  /** Höhe der Schulter über der Hand. */
  height: number
  /** Kleinster Ellenbogenwinkel der sichtbaren Arme. */
  elbow: number
  handX: number
  handY: number
}

/** Eingestellt mit echten Aufnahmen (schräg von vorne, von vorne, von der Seite). */
export const PUSHUP = {
  minArmVisibility: 0.3,
  /** Unten: Schulter höchstens auf diesem Anteil der gestreckten Armhöhe … */
  downRatio: 0.62,
  /** … und Ellenbogen mindestens so weit gebeugt. */
  downElbow: 115,
  /** Oder so tief, dass der Ellenbogen kaum gebeugt aussehen muss: Von vorne wirken die Arme fast gestreckt. */
  deepRatio: 0.6,
  deepElbow: 150,
  /** Oben: Schulter wieder auf diesem Anteil der gestreckten Armhöhe … */
  upRatio: 0.78,
  /** … oder deutlich über dem tiefsten Punkt. Hilft, wenn jemand vorher näher an der Kamera war. */
  upFromBottom: 1.7,
  upElbow: 140,
  minDwellMs: 200,
  /** So weit dürfen die Füße im Bild unter den Händen liegen (Anteil der Armhöhe). */
  maxFeetBelowHands: 0.3,
  /** So weit dürfen die Hände während eines Liegestützes wandern (Median, Anteil der Armhöhe). */
  maxHandShift: 0.3,
  /** Kniewinkel (Median über den Liegestütz), darunter gilt: auf den Knien. */
  minKneeAngle: 135,
  minKneeVisibility: 0.5,
  minAnkleVisibility: 0.4,
  /** Der Kniewinkel gilt nur, wenn die Beine in so vielen Bildern eines Liegestützes zu sehen sind. */
  minLegShare: 0.5,
  /** Die gestreckte Armhöhe ist der größte Wert der letzten Zeit. */
  referenceMs: 3000,
  /** Glättung nach Zeit, damit Handys mit wenigen Bildern pro Sekunde den tiefsten Punkt nicht verpassen. */
  smoothMs: 60,
  /** So lange darf die Erkennung ausfallen, ohne dass der Liegestütz verworfen wird. Passiert oft ganz unten. */
  maxGapMs: 1200,
}

const LOST_AFTER_FRAMES = 3
const RECOVER_AFTER_FRAMES = 3
const SIDES = [0, 1] as const

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

/**
 * Zählt Liegestütze daran, dass sich die Schultern zu den fest stehenden Händen senken.
 * Das gilt aus jeder Kamerarichtung. Zeit kommt nur aus `frame.t`.
 */
export class PushupEngine implements Counter {
  private state: State = "IDLE"
  private count = 0
  private lastRepAt: number | null = null
  private lastGoodAt = 0
  private badFrames = 0
  private goodFrames = 0
  private lostReason: Rejection | null = null
  private height: number | null = null
  private elbow: number | null = null
  private recent: { t: number; height: number }[] = []
  private reference = 0
  private lowest = 0
  private hand = { x: 0, y: 0 }
  private downAt = 0
  private handShifts: number[] = []
  private knees: number[] = []

  reset(): void {
    this.state = "IDLE"
    this.count = 0
    this.lastRepAt = null
    this.badFrames = 0
    this.goodFrames = 0
    this.lostReason = null
    this.forget()
  }

  snapshot(): Snapshot {
    return { state: this.state, count: this.count, angle: this.elbow, lastRepAt: this.lastRepAt }
  }

  step(frame: Frame): EngineEvent[] {
    const events: EngineEvent[] = []
    const { t } = frame
    if (this.state === "UP") this.transition("READY", t, events)
    if (frame.landmarks.length < POSE_LANDMARK_COUNT)
      events.push({ type: "warning", code: "no_pose", t })

    const pose = measure(frame)
    if (typeof pose === "string") {
      this.onRejected(pose, t, events)
      return events
    }
    this.badFrames = 0
    this.goodFrames++
    const alpha = 1 - Math.exp((this.lastGoodAt - t) / PUSHUP.smoothMs)
    this.lastGoodAt = t
    this.height = smooth(this.height, pose.height, alpha)
    this.elbow = smooth(this.elbow, pose.elbow, alpha)
    this.advance(frame, pose, this.height, this.elbow, events)
    return events
  }

  private advance(
    frame: Frame,
    pose: Pose,
    height: number,
    elbow: number,
    events: EngineEvent[]
  ): void {
    const { t } = frame
    switch (this.state) {
      case "IDLE":
      case "LOST":
        if (this.state === "LOST" && this.goodFrames < RECOVER_AFTER_FRAMES) return
        if (elbow < PUSHUP.upElbow) return
        this.recent = [{ t, height }]
        this.transition("READY", t, events)
        return
      case "READY": {
        this.recent = this.recent.filter((r) => t - r.t <= PUSHUP.referenceMs)
        this.recent.push({ t, height })
        this.reference = Math.max(...this.recent.map((r) => r.height))
        const bent = height <= this.reference * PUSHUP.downRatio && elbow <= PUSHUP.downElbow
        const deep = height <= this.reference * PUSHUP.deepRatio && elbow <= PUSHUP.deepElbow
        if (!bent && !deep) return
        this.downAt = t
        this.lowest = height
        this.hand = { x: pose.handX, y: pose.handY }
        this.handShifts = []
        this.knees = []
        this.collect(frame, pose)
        this.transition("DOWN", t, events)
        return
      }
      case "DOWN":
        this.collect(frame, pose)
        this.lowest = Math.min(this.lowest, height)
        if (elbow < PUSHUP.upElbow) return
        if (
          height < this.reference * PUSHUP.upRatio &&
          height < this.lowest * PUSHUP.upFromBottom
        )
          return
        this.finish(t, events)
        return
      case "UP":
        return
    }
  }

  private collect(frame: Frame, pose: Pose): void {
    this.handShifts.push(Math.hypot(pose.handX - this.hand.x, pose.handY - this.hand.y))
    const knee = kneeAngle(frame)
    if (knee !== null) this.knees.push(knee)
  }

  private finish(t: number, events: EngineEvent[]): void {
    this.recent = [{ t, height: this.height ?? 0 }]
    const durationMs = t - this.downAt
    // Median, weil eine verdeckte Hand in einzelnen Bildern springt.
    const handsMoved = median(this.handShifts) > this.reference * PUSHUP.maxHandShift
    if (durationMs < PUSHUP.minDwellMs || handsMoved) {
      this.transition("READY", t, events)
      return
    }
    // Ohne sichtbare Beine lässt sich nicht prüfen, ob jemand auf den Knien ist. Dann zählt es.
    const legsSeen =
      this.knees.length > 0 && this.knees.length >= this.handShifts.length * PUSHUP.minLegShare
    if (legsSeen && median(this.knees) < PUSHUP.minKneeAngle) {
      this.transition("READY", t, events)
      events.push({ type: "warning", code: "knees", t })
      return
    }
    this.count++
    this.lastRepAt = t
    this.transition("UP", t, events)
    events.push({ type: "rep", count: this.count, t, durationMs })
  }

  private onRejected(reason: Rejection, t: number, events: EngineEvent[]): void {
    const active = this.state === "READY" || this.state === "DOWN"
    if (active && reason === "low_visibility" && t - this.lastGoodAt < PUSHUP.maxGapMs) return
    this.badFrames++
    this.goodFrames = 0
    if (this.state === "LOST") {
      if (reason !== this.lostReason) {
        this.lostReason = reason
        events.push({ type: "warning", code: reason, t })
      }
      return
    }
    if (this.badFrames < LOST_AFTER_FRAMES) return
    this.lostReason = reason
    this.forget()
    this.transition("LOST", t, events)
    events.push({ type: "warning", code: reason, t })
  }

  private forget(): void {
    this.height = null
    this.elbow = null
    this.recent = []
    this.knees = []
  }

  private transition(to: State, t: number, events: EngineEvent[]): void {
    const from = this.state
    if (from === to) return
    this.state = to
    events.push({ type: "state", from, to, t })
  }
}

const smooth = (old: number | null, next: number, alpha: number) =>
  old === null ? next : alpha * next + (1 - alpha) * old

function measure({ landmarks: l }: Frame): Pose | Rejection {
  if (l.length < POSE_LANDMARK_COUNT) return "low_visibility"
  const arms = SIDES.map((s) => ({ shoulder: l[11 + s], elbow: l[13 + s], hand: l[15 + s] })).filter(
    (a) =>
      Math.min(a.shoulder.visibility, a.elbow.visibility, a.hand.visibility) >=
      PUSHUP.minArmVisibility
  )
  if (arms.length === 0) return "low_visibility"
  const handX = mean(arms.map((a) => a.hand.x))
  const handY = mean(arms.map((a) => a.hand.y))
  const height = mean(arms.map((a) => a.hand.y - a.shoulder.y))
  // Beim Stehen oder Knien stützen die Hände nicht: Die Füße liegen dann weit tiefer im Bild.
  const armLength = mean(
    arms.map(
      (a) =>
        Math.hypot(a.shoulder.x - a.elbow.x, a.shoulder.y - a.elbow.y) +
        Math.hypot(a.elbow.x - a.hand.x, a.elbow.y - a.hand.y)
    )
  )
  const feetY = (l[27].y + l[28].y) / 2
  if (height <= 0 || feetY - handY > PUSHUP.maxFeetBelowHands * armLength) return "not_plank"
  return {
    height,
    elbow: Math.min(...arms.map((a) => angleDeg(a.shoulder, a.elbow, a.hand))),
    handX,
    handY,
  }
}

/** Kniewinkel des besser sichtbaren Beins, null bei verdeckten Beinen. */
function kneeAngle({ landmarks: l }: Frame): number | null {
  const [best] = SIDES.map((s) => ({ hip: l[23 + s], knee: l[25 + s], ankle: l[27 + s] })).sort(
    (a, b) =>
      b.knee.visibility + b.ankle.visibility - (a.knee.visibility + a.ankle.visibility)
  )
  if (
    best.knee.visibility < PUSHUP.minKneeVisibility ||
    best.ankle.visibility < PUSHUP.minAnkleVisibility
  )
    return null
  return angleDeg(best.hip, best.knee, best.ankle)
}
