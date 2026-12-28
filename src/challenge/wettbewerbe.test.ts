import { describe, expect, it } from "vitest"
import { ausgang, fortschritt, ordne, plusTage, regelText, statusText, VORLAGEN, wochenende, zustand } from "./wettbewerbe"
import type { Wettbewerb, WettArt } from "./wettbewerbe"

const p = (name: string, wert: number, mehr: object = {}) => ({ name, wert, heute: 0, aus: null, wann: null, ich: false, ...mehr })
const w = (art: WettArt, mehr: Partial<Wettbewerb> = {}): Wettbewerb => ({
  id: "1", name: "Test", art, ziel: 100, plus: 0, start: "2027-01-10", ende: "2027-01-16", max: null,
  von: "Anna", meins: false, dabei: true, leute: [], ...mehr,
})

describe("regelText", () => {
  it("erklärt jede Art in einem Satz", () => {
    expect(regelText(w("meiste"))).toBe("Wer in 7 Tagen die meisten Liegestütze schafft, gewinnt.")
    expect(regelText(w("zuerst", { ziel: 1000 }))).toBe("Wer zuerst 1.000 Liegestütze schafft, gewinnt. Zeit: 7 Tage.")
    expect(regelText(w("taeglich", { ziel: 20 }))).toBe("7 Tage lang jeden Tag 20 Liegestütze. Wer einen Tag verpasst, ist raus.")
    expect(regelText(w("taeglich", { ziel: 10, plus: 5 }))).toBe(
      "7 Tage lang jeden Tag Liegestütze: am ersten Tag 10, dann täglich 5 mehr. Wer einen Tag verpasst, ist raus.")
    expect(regelText(w("gemeinsam", { ziel: 10000, ende: "2027-01-10" }))).toBe("Alle zusammen 10.000 Liegestütze an einem Tag.")
    expect(regelText(w("meiste", { ende: "2027-01-10" }))).toBe("Wer an einem Tag die meisten Liegestütze schafft, gewinnt.")
  })
})

it("zustand und statusText richten sich nach Start und Ende", () => {
  const x = w("meiste")
  expect([zustand(x, "2027-01-09"), zustand(x, "2027-01-10"), zustand(x, "2027-01-16"), zustand(x, "2027-01-17")])
    .toEqual(["kommt", "laeuft", "laeuft", "vorbei"])
  expect(statusText(x, "2027-01-08")).toBe("Startet in 2 Tagen")
  expect(statusText(x, "2027-01-09")).toBe("Startet morgen")
  expect(statusText(x, "2027-01-14")).toBe("Noch 3 Tage")
  expect(statusText(x, "2027-01-16")).toBe("Endet heute um Mitternacht")
  expect(statusText(x, "2027-01-20")).toBe("Beendet")
})

describe("ordne", () => {
  const platz = (x: Wettbewerb) => ordne(x).map((z) => [z.platz, z.name])
  it("meiste und gemeinsam: nach Anzahl, Gleichstand teilt den Platz", () => {
    const leute = [p("A", 5), p("B", 9), p("C", 9)]
    expect(platz(w("meiste", { leute }))).toEqual([[1, "B"], [1, "C"], [3, "A"]])
    expect(platz(w("gemeinsam", { leute }))).toEqual([[1, "B"], [1, "C"], [3, "A"]])
  })
  it("zuerst: Wer das Ziel früher erreicht, steht vorn, auch mit weniger Liegestützen", () =>
    expect(platz(w("zuerst", { leute: [
      p("A", 140, { wann: "2027-01-12T10:00:00Z" }), p("B", 100, { wann: "2027-01-12T09:00:00+00:00" }), p("C", 99),
    ] }))).toEqual([[1, "B"], [2, "A"], [3, "C"]]))
  it("taeglich: Alle, die noch dabei sind, teilen sich Platz 1", () =>
    expect(platz(w("taeglich", { leute: [p("A", 3), p("B", 4), p("C", 1, { aus: 2 }), p("D", 2, { aus: 3 })] })))
      .toEqual([[1, "B"], [1, "A"], [3, "D"], [4, "C"]]))
})

it("fortschritt zeigt den eigenen Stand, bei gemeinsamen Zielen den aller", () => {
  const ich = { ich: true }
  expect(fortschritt(w("zuerst", { leute: [p("A", 40, ich)] }), "2027-01-11")).toEqual({ ist: 40, ziel: 100, text: "40 von 100" })
  expect(fortschritt(w("gemeinsam", { leute: [p("A", 40, ich), p("B", 30)] }), "2027-01-11")).toEqual({ ist: 70, ziel: 100, text: "Zusammen 70 von 100" })
  // Tag 3 mit Steigerung: 10 + 2 * 5
  expect(fortschritt(w("taeglich", { ziel: 10, plus: 5, leute: [p("A", 2, { ich: true, heute: 12 })] }), "2027-01-12"))
    .toEqual({ ist: 12, ziel: 20, text: "Heute 12 von 20" })
  expect(fortschritt(w("taeglich", { leute: [p("A", 1, { ich: true, aus: 2 })] }), "2027-01-14")).toEqual({ ist: 0, ziel: 1, text: "Ausgeschieden an Tag 2" })
  expect(fortschritt(w("meiste", { leute: [p("A", 40, ich), p("B", 80)] }), "2027-01-11")).toEqual({ ist: 40, ziel: 80, text: "40, das ist Platz 2" })
  expect(fortschritt(w("meiste", { leute: [p("B", 80)] }), "2027-01-11")).toBeNull()
})

it("ausgang nennt am Ende, wer gewonnen hat", () => {
  expect(ausgang(w("meiste", { leute: [p("A", 5), p("B", 9), p("C", 9)] }))).toBe("Gewonnen: B und C")
  expect(ausgang(w("meiste", { leute: [p("A", 0)] }))).toBe("Niemand hat gewonnen.")
  expect(ausgang(w("zuerst", { leute: [p("A", 99)] }))).toBe("Niemand hat gewonnen.")
  expect(ausgang(w("taeglich", { leute: [p("A", 7), p("B", 2, { aus: 3 })] }))).toBe("Durchgehalten: A")
  expect(ausgang(w("gemeinsam", { leute: [p("A", 60), p("B", 40)] }))).toBe("Gemeinsam geschafft!")
  expect(ausgang(w("gemeinsam", { leute: [p("A", 60)] }))).toBe("Diesmal nicht geschafft: 60 von 100")
})

it("wochenende findet den nächsten Samstag, am Wochenende selbst den folgenden", () => {
  expect(wochenende("2027-01-01")).toBe("2027-01-02")
  expect(wochenende("2027-01-02")).toBe("2027-01-02")
  expect(wochenende("2027-01-03")).toBe("2027-01-09")
})

it("Vorlagen beginnen nie vor dem 1. Januar", () => {
  for (const v of VORLAGEN) {
    const a = v.angaben("2026-12-28")
    expect(a.start >= "2027-01-01").toBe(true)
    expect(a.tage).toBeGreaterThan(0)
  }
})

it("plusTage rechnet vor und zurück", () => {
  expect(plusTage("2027-01-01", 0)).toBe("2027-01-01")
  expect(plusTage("2027-02-27", 2)).toBe("2027-03-01")
  expect(plusTage("2027-01-01", -9)).toBe("2026-12-23")
})
