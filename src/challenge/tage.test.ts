import { describe, expect, it } from "vitest"
import { beispiel, datumBerlin, LEER, lade, lage, neuStart, plusEins, tagesListe, stufeGeschafft } from "./tage"

const mit = (start: string, ...zahlen: number[]) => ({
  start,
  tage: Object.fromEntries(tagesListe(start, zahlen.length).map((d, i) => [d, zahlen[i]])),
})

describe("datumBerlin", () => {
  it("wechselt um Mitternacht deutscher Zeit, auch im Sommer", () => {
    expect(datumBerlin(new Date("2026-12-31T22:59:00Z"))).toBe("2026-12-31")
    expect(datumBerlin(new Date("2026-12-31T23:00:00Z"))).toBe("2027-01-01")
    expect(datumBerlin(new Date("2027-07-01T22:00:00Z"))).toBe("2027-07-02")
  })
})

describe("lage", () => {
  it("zählt vor dem 1. Januar die Tage bis zum Start", () => {
    expect(lage(LEER, "2026-12-28")).toMatchObject({ phase: "vorher", nochTage: 4 })
  })
  it("beginnt für jede Person mit Tag 1", () => {
    expect(lage(LEER, "2027-03-05")).toMatchObject({ phase: "laeuft", tag: 1, heute: 0, noch: 1 })
  })
  it("zeigt Tag, Rest und Serie bis gestern, solange heute offen ist", () => {
    expect(lage(mit("2027-01-01", 1, 2, 1), "2027-01-03")).toMatchObject({
      tag: 3, heute: 1, noch: 2, serie: 2, laengste: 2, gesamt: 4,
    })
  })
  it("zählt heute zur Serie, sobald das Ziel erreicht ist, und nie negativ", () => {
    expect(lage(mit("2027-01-01", 1, 2, 7), "2027-01-03")).toMatchObject({ noch: 0, serie: 3 })
  })
  it("lässt nach dem ersten verpassten Tag ausscheiden, was später kommt, ändert nichts mehr", () => {
    const s = mit("2027-01-01", 1, 2, 3, 0, 5, 9)
    expect(lage(s, "2027-01-04")).toMatchObject({ phase: "laeuft", tag: 4, serie: 3 })
    expect(lage(s, "2027-01-06")).toMatchObject({
      phase: "aus", tag: 4, serie: 0, laengste: 3, noch: 0, heute: 9, gesamt: 20, geschafft: [true, true, true, false],
    })
    expect(lage(s, "2029-01-01")).toMatchObject({ phase: "aus", tag: 4 })
  })
  it("überträgt nichts auf den nächsten Tag", () => {
    expect(lage(mit("2027-01-01", 5, 1), "2027-01-03")).toMatchObject({ phase: "aus", tag: 2 })
  })
  it("behält die längste Serie aus früheren Versuchen", () => {
    const s = { ...mit("2027-02-01", 1), versuche: [{ start: "2027-01-01", aus: 20 }] }
    expect(lage(s, "2027-02-01")).toMatchObject({ phase: "laeuft", tag: 1, serie: 1, laengste: 19 })
  })
  it("rechnet über die Zeitumstellung richtig", () => {
    expect(lage(mit("2027-03-27", 1, 2), "2027-03-29")).toMatchObject({ tag: 3 })
  })
  it("endet nach Tag 365", () => {
    const s = mit("2027-01-01", ...Array.from({ length: 365 }, (_, i) => i + 1))
    expect(lage(s, "2027-12-31")).toMatchObject({ phase: "laeuft", tag: 365 })
    expect(lage(s, "2028-01-01")).toMatchObject({ phase: "vorbei", serie: 365 })
    expect(lage({ ...s, tage: { ...s.tage, "2027-12-31": 364 } }, "2028-01-01")).toMatchObject({ phase: "aus", tag: 365 })
  })
})

describe("plusEins", () => {
  it("setzt beim ersten Liegestütz den Start und zählt weiter", () => {
    const a = plusEins(plusEins(LEER, "2027-01-04"), "2027-01-04")
    expect(a).toEqual({ start: "2027-01-04", tage: { "2027-01-04": 2 } })
  })
  it("schreibt einen Satz über Mitternacht dem Tag gut, an dem er begann", () => {
    const s = mit("2027-01-01", 1, 2, 1)
    expect(plusEins(s, "2027-01-02").tage).toMatchObject({ "2027-01-02": 3, "2027-01-03": 1 })
  })
  it("zählt nach dem Ausscheiden frei weiter", () => {
    const s = plusEins(mit("2027-01-01", 1, 0), "2027-01-05")
    expect(s.tage["2027-01-05"]).toBe(1)
    expect(lage(s, "2027-01-05")).toMatchObject({ phase: "aus", tag: 2, gesamt: 2 })
  })
  it("speichert vor dem 1. Januar nichts", () => {
    expect(plusEins(LEER, "2026-12-31")).toEqual(LEER)
  })
})

describe("neuStart", () => {
  it("beginnt heute bei Tag 1 und merkt sich den alten Versuch", () => {
    const s = neuStart(mit("2027-01-01", 1, 2, 0), "2027-01-09")
    expect(s).toMatchObject({ start: "2027-01-09", versuche: [{ start: "2027-01-01", aus: 3 }] })
    expect(lage(s, "2027-01-09")).toMatchObject({ phase: "laeuft", tag: 1, laengste: 2, gesamt: 3 })
    expect(lade(JSON.stringify(s))).toEqual(s)
  })
  it("geht nicht, solange man noch dabei ist", () => {
    const s = mit("2027-01-01", 1, 2)
    expect(neuStart(s, "2027-01-03")).toEqual(s)
  })
})

describe("lade", () => {
  it("fängt bei fehlenden oder kaputten Daten leer an", () => {
    for (const t of [null, "{", "null", '{"start":"x","tage":{}}', '{"start":"2027-01-01","tage":{"2027-01-01":-3}}'])
      expect(lade(t)).toEqual(LEER)
  })
  it("liest gespeicherte Daten", () => {
    const s = mit("2027-01-01", 1, 2)
    expect(lade(JSON.stringify(s))).toEqual(s)
  })
})

it("beispiel zeigt Tag 23 mit 14 geschafften", () => {
  const b = beispiel("2026-12-28")
  expect(lage(b, "2026-12-28")).toMatchObject({ phase: "laeuft", tag: 23, heute: 14, noch: 9, serie: 22, gesamt: 267 })
})

it("stufeGeschafft gilt nur für den Satz, der das Tagesziel erreicht", () => {
  expect(stufeGeschafft(14, 9, 23)).toBe(true)
  expect(stufeGeschafft(14, 12, 23)).toBe(true)
  expect(stufeGeschafft(14, 8, 23)).toBe(false)
  expect(stufeGeschafft(23, 5, 23)).toBe(false)
  expect(stufeGeschafft(0, 5, null)).toBe(false)
})
