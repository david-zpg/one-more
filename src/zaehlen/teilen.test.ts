import { describe, expect, it, vi } from "vitest"
import { plankFrame } from "../features/rep-counter/domain/testing/plank-frame"
import { baueAufnahme, pruefeAufnahme } from "./aufnahme-daten"
import { teileDatei, testdatei } from "./teilen"

const frames = [plankFrame({ depth: 0.123456, t: 10.7 })]

describe("baueAufnahme", () => {
  it("rundet und bleibt gültig, auch wenn eine Sichtbarkeit fehlt", () => {
    const f = structuredClone(frames)
    Reflect.deleteProperty(f[0].landmarks[0], "visibility")
    const a = baueAufnahme(f, 5, "x")
    expect(pruefeAufnahme(JSON.parse(JSON.stringify(a)))).toEqual(a)
    expect(a.frames[0].t).toBe(11)
    expect(a.frames[0].landmarks[11].y).toBe(0.1235)
  })
  it("ordnet 0 als Satz ohne Liegestütze ein", () => {
    expect(baueAufnahme(frames, 0, "").art).toBe("kein-liegestuetz")
    expect(baueAufnahme(frames, 3, "").art).toBe("liegestuetz")
    expect(baueAufnahme(frames, null, "").art).toBe("liegestuetz")
  })
})

describe("Testdatei", () => {
  it("ist eine Textdatei mit gültiger Aufnahme samt gezählter Zahl", async () => {
    const d = testdatei(frames, 5, 4, "iPhone", new Date("2026-12-28T10:20:30Z"))
    expect(d.name).toBe("liegestuetze-test-2026-12-28T10-20-30.txt")
    expect(d.type).toBe("text/plain")
    const a = pruefeAufnahme(JSON.parse(await d.text()))
    expect(a?.echt).toBe(5)
    expect(a?.notiz).toBe("am Handy gezählt: 4 | iPhone")
  })
})

describe("teileDatei", () => {
  const datei = new File(["x"], "a.txt", { type: "text/plain" })
  it("nutzt das Teilen-Menü, wenn das Handy Dateien teilen kann", async () => {
    const share = vi.fn(() => Promise.resolve())
    const laden = vi.fn()
    expect(await teileDatei(datei, { canShare: () => true, share }, laden)).toBe("geteilt")
    expect(share).toHaveBeenCalledWith({ files: [datei] })
    expect(laden).not.toHaveBeenCalled()
  })
  it("speichert die Datei, wenn Teilen nicht geht", async () => {
    const laden = vi.fn()
    expect(await teileDatei(datei, {}, laden)).toBe("gespeichert")
    expect(laden).toHaveBeenCalledWith(datei)
  })
  it("macht nichts, wenn die Person das Menü schließt", async () => {
    const laden = vi.fn()
    const share = () => Promise.reject(new DOMException("", "AbortError"))
    expect(await teileDatei(datei, { canShare: () => true, share }, laden)).toBe("abgebrochen")
    expect(laden).not.toHaveBeenCalled()
  })
  it("speichert die Datei, wenn das Teilen scheitert", async () => {
    const laden = vi.fn()
    const share = () => Promise.reject(new DOMException("", "NotAllowedError"))
    expect(await teileDatei(datei, { canShare: () => true, share }, laden)).toBe("gespeichert")
  })
})
