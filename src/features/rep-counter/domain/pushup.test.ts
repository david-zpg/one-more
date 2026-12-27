import { describe, expect, it } from "vitest"
import { angleDeg, correctAspect, torsoTilt } from "./angles"
import { EXERCISES } from "./exercises"
import { RepEngine } from "./rep-engine"
import { pushupFrame } from "./testing/pushup-frame"

const REP = [170, 170, 150, 120, 95, 80, 80, 80, 80, 80, 120, 150, 170, 170, 170, 170]

const play = (tilt: number, hip: (i: number) => number = () => 1) => {
  const e = new RepEngine(EXERCISES.pushup)
  const events = REP.flatMap((a, i) => e.step(pushupFrame(a, tilt, i * 50, hip(i))))
  return { e, events }
}

describe("Liegestütz-Lage", () => {
  it("zählt in Liegestützlage", () => expect(play(20).e.snapshot().count).toBe(1))

  it("zählt auch, wenn die Kamera gestreckte Arme nur mit 150° misst", () => {
    const e = new RepEngine(EXERCISES.pushup)
    REP.forEach((a, i) => e.step(pushupFrame(Math.min(a, 150), 20, i * 50)))
    expect(e.snapshot().count).toBe(1)
  })

  it("zählt halbe Liegestütze nicht", () => {
    const e = new RepEngine(EXERCISES.pushup)
    REP.forEach((a, i) => e.step(pushupFrame(Math.max(a, 105), 20, i * 50)))
    expect(e.snapshot().count).toBe(0)
  })

  it("zählt nicht im Stehen und nennt den Grund", () => {
    const { e, events } = play(90)
    expect(e.snapshot().count).toBe(0)
    expect(events).toContainEqual(expect.objectContaining({ type: "warning", code: "not_plank" }))
  })

  it("übersteht zwei Bilder mit verdeckter Hüfte", () =>
    expect(play(20, (i) => (i === 7 || i === 8 ? 0.1 : 1)).e.snapshot().count).toBe(1))

  it("meldet dauerhaft verdeckte Hüfte als schlecht sichtbar", () => {
    const { e, events } = play(20, () => 0.1)
    expect(e.snapshot().count).toBe(0)
    expect(events).toContainEqual(
      expect.objectContaining({ type: "warning", code: "low_visibility" })
    )
  })

  it("meldet einen neuen Grund auch im Zustand LOST genau einmal", () => {
    const e = new RepEngine(EXERCISES.pushup)
    const events = [
      ...[0, 1, 2, 3].flatMap((i) => e.step({ t: i * 50, landmarks: [] })),
      ...[4, 5, 6, 7].flatMap((i) => e.step(pushupFrame(170, 90, i * 50))),
    ]
    expect(events.filter((x) => x.type === "warning" && x.code === "not_plank")).toHaveLength(1)
  })
})

describe("torsoTilt", () => {
  it("misst die Neigung zur Waagerechten, egal in welche Richtung der Kopf zeigt", () => {
    expect(torsoTilt(pushupFrame(170, 20, 0), 0.6)).toBeCloseTo(20)
    expect(torsoTilt(pushupFrame(170, 160, 0), 0.6)).toBeCloseTo(20)
    expect(torsoTilt(pushupFrame(170, 90, 0), 0.6)).toBeCloseTo(90)
  })
  it("liefert null, wenn die Hüfte nicht sichtbar ist", () =>
    expect(torsoTilt(pushupFrame(170, 20, 0, 0.1), 0.6)).toBeNull())
})

describe("correctAspect", () => {
  it("misst im Hochformat denselben Winkel wie in echten Pixeln", () => {
    const p = (x: number, y: number) => ({ x: x / 480, y: y / 640, z: 0, visibility: 1 })
    const [a, b, c] = correctAspect([p(100, 100), p(200, 200), p(300, 100)], 480 / 640)
    expect(angleDeg(a, b, c)).toBeCloseTo(90)
  })
})
