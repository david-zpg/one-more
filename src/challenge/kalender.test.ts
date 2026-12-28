import { expect, it } from "vitest"
import { monate } from "./kalender"

const stand = { start: "2027-01-01", tage: { "2027-01-01": 1, "2027-01-02": 1, "2027-01-04": 2 } }
it("färbt geschaffte, angefangene und kommende Tage, nach dem Ausscheiden zählt keiner mehr", () => {
  const [januar] = monate(stand, "2027-01-04")
  expect(januar.name).toBe("Januar 2027")
  expect(januar.tage.slice(0, 5).map((t) => t.art)).toEqual(["ja", "teil", "frei", "frei", "frei"])
  expect(januar.tage).toHaveLength(31)
  const art = (tage: object, heute: string) =>
    monate({ start: "2027-01-01", tage: { ...tage } }, heute)[0].tage.slice(0, 4).map((t) => t.art)
  expect(art({ "2027-01-01": 1 }, "2027-01-02")).toEqual(["ja", "heute", "kommt", "kommt"])
  expect(art({ "2027-01-01": 1 }, "2027-01-03")).toEqual(["ja", "nein", "frei", "frei"])
})
it("beginnt die Woche mit Montag", () => {
  // Der 1. Januar 2027 ist ein Freitag, der 1. Februar ein Montag.
  const m = monate(stand, "2027-01-04")
  expect(m[0].leer).toBe(4)
  expect(m[1].leer).toBe(0)
})
it("zeigt 365 Tage ab dem eigenen Start, auch über den Jahreswechsel", () => {
  const m = monate({ start: "2027-03-10", tage: {} }, "2027-03-10")
  expect(m.reduce((n, x) => n + x.tage.length, 0)).toBe(365)
  expect(m[0].tage[0].tag).toBe(10)
  expect(m[0].leer).toBe(2)
  expect(m.at(-1)!.name).toBe("März 2028")
})
it("zeigt vor dem Start das ganze Jahr 2027 als kommend", () => {
  const m = monate({ start: null, tage: {} }, "2026-12-28")
  expect(m).toHaveLength(12)
  expect(m.every((x) => x.tage.every((t) => t.art === "kommt"))).toBe(true)
})
