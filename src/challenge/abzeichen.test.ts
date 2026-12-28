import { expect, it } from "vitest"
import { abzeichen, level } from "./abzeichen"
import type { Stand } from "./tage"
import { lage, tagesListe } from "./tage"

const stand = (n: number) => ({
  start: "2027-01-01",
  tage: Object.fromEntries(tagesListe("2027-01-01", n).map((d, i) => [d, i + 1])),
})
const da = (n: number, best = {}) =>
  hat(stand(n), tagesListe("2027-01-01", n)[n - 1], best)
/** Ohne die Abzeichen, die es schon am ersten Tag gibt. */
function hat(s: Stand, heute: string, best = {}) {
  return abzeichen(lage(s, heute), best, s).filter((a) => a.ist >= a.ziel && a.id !== "anfang").map((a) => a.id)
}

it("gibt am Anfang keine Abzeichen", () => {
  const leer = { start: null, tage: {} }
  expect(abzeichen(lage(leer, "2026-12-30"), {}, leer).every((a) => a.ist === 0)).toBe(true)
  expect(da(6)).toEqual([])
})
it("gibt Abzeichen für Serie, Gesamtzahl und Challenges", () => {
  expect(da(7)).toEqual(["serie7"])
  expect(da(14)).toEqual(["serie7", "gesamt100"])
  expect(da(100)).toEqual(["serie7", "serie30", "serie100", "gesamt100", "gesamt1000", "monat1", "monat3", "tag100"])
  expect(da(1, { minute: 30, pausenlos: 49 })).toEqual(["minute30"])
})
it("gibt am Ende alle Jahresabzeichen", () => {
  expect(da(365)).toContain("serie365")
  expect(da(365)).toContain("gesamt50000")
})
it("nimmt ein Abzeichen nicht wieder weg, wenn die Serie reißt", () => {
  const s = stand(7)
  expect(abzeichen(lage(s, "2027-01-20"), {}, s).find((a) => a.id === "serie7")!.ist).toBe(7)
})

/** Schafft ab dem Start so viele Tage. */
const lauf = (start: string, n: number) => Object.fromEntries(tagesListe(start, n).map((d, i) => [d, i + 1]))

it("kennt alle, die am 1. Januar angefangen haben, auch nach einem Neustart", () => {
  const anfang = (s: Stand, heute: string) => abzeichen(lage(s, heute), {}, s).find((a) => a.id === "anfang")?.ist
  expect(anfang(stand(1), "2027-01-01")).toBe(1)
  expect(anfang({ start: "2027-01-02", tage: { "2027-01-02": 1 } }, "2027-01-02")).toBeUndefined()
  expect(anfang({ start: "2027-01-01", tage: {} }, "2027-01-02")).toBe(0)
  expect(anfang({ start: "2027-01-10", tage: lauf("2027-01-01", 3), versuche: [{ start: "2027-01-01", aus: 4 }] }, "2027-01-10")).toBe(1)
})
it("zählt volle Kalendermonate, keine angebrochenen", () => {
  const s = { start: "2027-01-02", tage: lauf("2027-01-02", 58) }
  expect(hat(s, "2027-02-27")).not.toContain("monat1")
  expect(hat(s, "2027-02-28")).toContain("monat1")
})
it("belohnt das Zurückkommen und nimmt es nicht wieder weg", () => {
  const s: Stand = {
    start: "2027-01-10",
    tage: { ...lauf("2027-01-01", 3), ...lauf("2027-01-10", 7) },
    versuche: [{ start: "2027-01-01", aus: 4 }],
  }
  expect(hat(s, "2027-01-15")).not.toContain("comeback")
  expect(hat(s, "2027-01-16")).toContain("comeback")
  expect(hat({ ...s, start: "2027-02-01", versuche: [...s.versuche!, { start: "2027-01-10", aus: 8 }] }, "2027-02-01")).toContain("comeback")
  expect(da(20)).not.toContain("comeback")
})
it("gibt die doppelte Stufe erst ab Tag 10", () => {
  const mit = (tag: number, n: number) => ({ start: "2027-01-01", tage: { ...lauf("2027-01-01", 12), [`2027-01-${String(tag).padStart(2, "0")}`]: n } })
  expect(hat(mit(9, 18), "2027-01-12")).not.toContain("doppelt")
  expect(hat(mit(10, 19), "2027-01-12")).not.toContain("doppelt")
  expect(hat(mit(10, 20), "2027-01-12")).toContain("doppelt")
})
it("gibt Abzeichen für den besten Satz", () => expect(da(1, { satz: 50 })).toEqual(["satz25", "satz50"]))

it("level steigt mit allen Liegestützen", () => {
  expect(level(0)).toEqual({ nr: 1, name: "Erste Stufe", von: 0, bis: 50 })
  expect(level(49).nr).toBe(1)
  expect(level(50)).toMatchObject({ nr: 2, von: 50, bis: 250 })
  expect(level(66_794).nr).toBe(10)
  expect(level(66_795)).toEqual({ nr: 11, name: "Ganz oben", von: 66_795, bis: null })
})
