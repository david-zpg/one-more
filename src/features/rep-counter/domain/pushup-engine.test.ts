import { describe, expect, it } from "vitest"
import { PushupEngine } from "./pushup-engine"
import { plankFrame, standingFrame } from "./testing/plank-frame"
import type { PlankOptions } from "./testing/plank-frame"
import type { EngineEvent, Frame } from "./types"

/** Ein Liegestütz: oben halten, runter bis `bottom`, wieder hoch. 50 ms je Bild. */
const REP = [0, 0, 0, 0, 0.2, 0.4, 0.6, 0.6, 0.6, 0.6, 0.6, 0.4, 0.2, 0, 0, 0, 0, 0]
const rep = (startT = 0, bottom = 0.6, extra: Partial<PlankOptions> = {}): Frame[] =>
  REP.map((d, i) => plankFrame({ depth: (d / 0.6) * bottom, t: startT + i * 50, ...extra }))
const run = (frames: Frame[], e = new PushupEngine()) => {
  const events: EngineEvent[] = frames.flatMap((f) => e.step(f))
  return { e, events, count: e.snapshot().count }
}
const codes = (events: EngineEvent[]) =>
  events.flatMap((x) => (x.type === "warning" ? [x.code] : []))

describe("PushupEngine", () => {
  it("zählt volle Liegestütze", () => {
    const { events, count } = run([...rep(), ...rep(1000), ...rep(2000)])
    expect(count).toBe(3)
    expect(events.filter((x) => x.type === "rep").map((x) => x.count)).toEqual([1, 2, 3])
  })

  it("zählt halbe Liegestütze nicht", () => expect(run(rep(0, 0.25)).count).toBe(0))

  it("zählt Liegestütze auf den Knien nicht und sagt warum", () => {
    const { events, count } = run(rep(0, 0.6, { legs: "knees" }))
    expect(count).toBe(0)
    expect(codes(events)).toEqual(["knees"])
  })

  it("zählt nach Knie-Liegestützen richtige wieder mit", () =>
    expect(run([...rep(0, 0.6, { legs: "knees" }), ...rep(1000)]).count).toBe(1))

  it("zählt nicht, wenn die Beine verdeckt sind, und sagt warum", () => {
    const { events, count } = run(rep(0, 0.6, { legVisibility: 0.2 }))
    expect(count).toBe(0)
    expect(codes(events)).toEqual(["legs"])
  })

  it("merkt schon vor dem ersten Liegestütz, dass die Beine fehlen, und auch, wenn sie wieder da sind", () => {
    const oben = (t: number, legVisibility: number) =>
      Array.from({ length: 30 }, (_, i) => plankFrame({ depth: 0, t: t + i * 50, legVisibility }))
    const { e } = run(oben(0, 0.2))
    expect(e.snapshot().legsHidden).toBe(true)
    run(oben(1500, 1), e)
    expect(e.snapshot().legsHidden).toBe(false)
  })

  it("verzeiht, wenn die Beine nur kurz verdeckt sind, aber nicht die meiste Zeit", () => {
    const verdeckt = (von: number, bis: number) =>
      rep().map((f, i) =>
        i >= von && i <= bis
          ? { ...f, landmarks: f.landmarks.map((l, k) => (k >= 25 && k <= 28 ? { ...l, visibility: 0.1 } : l)) }
          : f
      )
    expect(run(verdeckt(8, 9)).count).toBe(1)
    expect(run(verdeckt(7, 17)).count).toBe(0)
  })

  it("zählt Armbeugen im Stehen nicht", () => {
    const curls = [0, 0, 0, 0, 0.3, 0.7, 1, 1, 1, 1, 0.7, 0.3, 0, 0, 0, 0]
    const { events, count } = run([...curls, ...curls].map((c, i) => standingFrame(c, i * 50)))
    expect(count).toBe(0)
    expect(codes(events)).toContain("not_plank")
  })

  it("zählt nicht, wenn sich statt der Schulter die Hände bewegen", () => {
    const frames = rep().map((f) => {
      const lift = f.landmarks[11].y
      return {
        t: f.t,
        landmarks: f.landmarks.map((l, i) =>
          i === 11 || i === 12 || i === 15 || i === 16
            ? { ...l, y: l.y - lift }
            : i === 13 || i === 14
              ? { ...l, y: l.y - lift }
              : l
        ),
      }
    })
    expect(run(frames).count).toBe(0)
  })

  it("zählt alle, wenn man beim Runtergehen erst viel näher an der Kamera ist", () => {
    const near = Array.from({ length: 10 }, (_, i) => {
      const f = plankFrame({ depth: 0, t: i * 50 })
      return { t: f.t, landmarks: f.landmarks.map((l) => ({ ...l, x: l.x * 1.6, y: l.y * 1.6 })) }
    })
    expect(run([...near, ...rep(500), ...rep(1400), ...rep(2300)]).count).toBe(3)
  })

  it("zählt nicht, wenn man unten nur ein Stück hochkommt", () => {
    const depths = [0, 0, 0, 0, 0.3, 0.6, 0.6, 0.6, 0.6, 0.4, 0.4, 0.4, 0.6, 0.6, 0.4, 0.4, 0.4]
    expect(run(depths.map((depth, i) => plankFrame({ depth, t: i * 50 }))).count).toBe(0)
  })

  it("verzeiht einzelne Sprünge einer verdeckten Hand", () => {
    const frames = rep()
    for (const i of [8, 9]) frames[i].landmarks[16].x += 1.2
    expect(run(frames).count).toBe(1)
  })

  it("zählt nicht, wenn die Hände beim Hochkommen woanders aufgesetzt sind", () => {
    const frames = rep()
    for (const f of frames.slice(7)) for (const i of [15, 16]) f.landmarks[i].x += 0.5
    expect(run(frames).count).toBe(0)
  })

  it("übersteht zwei schlecht sichtbare Bilder mitten im Liegestütz", () => {
    const frames = rep().map((f, i) =>
      i === 7 || i === 8 ? plankFrame({ depth: 0.6, t: f.t, handVisibility: 0.1 }) : f
    )
    expect(run(frames).count).toBe(1)
  })

  it("verwirft den Liegestütz, wenn die Hände länger verschwinden", () => {
    const frames = rep().map((f, i) =>
      i >= 7 && i <= 10 ? plankFrame({ depth: 0.6, t: f.t, handVisibility: 0.1 }) : f
    )
    const { events, count } = run(frames)
    expect(count).toBe(0)
    expect(codes(events)).toEqual(["low_visibility"])
  })

  it("meldet einen neuen Grund auch im Zustand LOST genau einmal", () => {
    const { events } = run([
      ...[0, 1, 2, 3].map((i) => ({ t: i * 50, landmarks: [] })),
      ...[4, 5, 6, 7].map((i) => standingFrame(0, i * 50)),
    ])
    expect(codes(events).filter((c) => c === "not_plank")).toHaveLength(1)
  })

  it("reset beginnt wieder bei null", () => {
    const { e } = run(rep())
    e.reset()
    expect(e.snapshot()).toEqual({ state: "IDLE", count: 0, angle: null, lastRepAt: null, legsHidden: false })
  })
})
