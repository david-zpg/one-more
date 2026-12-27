// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { haltWach, weiterNachPause } from "./geraet"

const sichtbar = (hidden: boolean) => {
  Object.defineProperty(document, "hidden", { value: hidden, configurable: true })
  document.dispatchEvent(new Event("visibilitychange"))
}
const video = (paused: boolean) => {
  const play = vi.fn(() => Promise.resolve())
  return { play, element: { paused, play } as unknown as HTMLVideoElement }
}

describe("weiterNachPause", () => {
  let stop = () => {}
  afterEach(() => stop())

  it("startet ein pausiertes Video bei der Rückkehr genau einmal", () => {
    const v = video(true)
    stop = weiterNachPause(v.element)
    sichtbar(true)
    expect(v.play).not.toHaveBeenCalled()
    sichtbar(false)
    expect(v.play).toHaveBeenCalledTimes(1)
  })
  it("lässt ein laufendes Video in Ruhe", () => {
    const v = video(false)
    stop = weiterNachPause(v.element)
    sichtbar(false)
    expect(v.play).not.toHaveBeenCalled()
  })
  it("reagiert nach dem Abmelden nicht mehr", () => {
    const v = video(true)
    weiterNachPause(v.element)()
    sichtbar(false)
    expect(v.play).not.toHaveBeenCalled()
  })
})

describe("haltWach", () => {
  it("wirft nicht ohne Unterstützung", async () => {
    const frei = await haltWach()
    expect(() => frei()).not.toThrow()
  })
  it("fordert die Sperre nach der Rückkehr neu an und gibt sie am Ende frei", async () => {
    const release = vi.fn(() => Promise.resolve())
    const request = vi.fn(() => Promise.resolve({ release }))
    Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true })
    const frei = await haltWach()
    sichtbar(false)
    await Promise.resolve()
    expect(request).toHaveBeenCalledTimes(2)
    frei()
    expect(release).toHaveBeenCalled()
    Reflect.deleteProperty(navigator, "wakeLock")
  })
})
