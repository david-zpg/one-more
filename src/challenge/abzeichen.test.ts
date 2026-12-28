import { expect, it } from "vitest"
import { abzeichen } from "./abzeichen"
import { lage, tagesListe } from "./tage"

const stand = (n: number) => ({
  start: "2027-01-01",
  tage: Object.fromEntries(tagesListe("2027-01-01", n).map((d, i) => [d, i + 1])),
})
const da = (n: number, best = {}) =>
  abzeichen(lage(stand(n), tagesListe("2027-01-01", n)[n - 1]), best).filter((a) => a.ist >= a.ziel).map((a) => a.id)

it("gibt am Anfang keine Abzeichen", () => {
  expect(abzeichen(lage({ start: null, tage: {} }, "2026-12-30"), {}).every((a) => a.ist === 0)).toBe(true)
  expect(da(6)).toEqual([])
})
it("gibt Abzeichen für Serie, Gesamtzahl, Stufen und Challenges", () => {
  expect(da(7)).toEqual(["serie7"])
  expect(da(14)).toEqual(["serie7", "gesamt100"])
  expect(da(100)).toEqual(["serie7", "serie30", "serie100", "gesamt100", "gesamt1000", "stufe50", "stufe100"])
  expect(da(1, { minute: 30, pausenlos: 49 })).toEqual(["minute30"])
})
it("gibt am Ende alle Jahresabzeichen", () => {
  expect(da(365)).toContain("serie365")
  expect(da(365)).toContain("gesamt50000")
})
it("nimmt ein Abzeichen nicht wieder weg, wenn die Serie reißt", () => {
  const s = stand(7)
  expect(abzeichen(lage(s, "2027-01-20"), {}).find((a) => a.id === "serie7")!.ist).toBe(7)
})
