import { expect, it } from "vitest"
import { ladeSaetze, merke, ohneGesendete } from "./saetze"

const satz = (id: string, anzahl: number) => ({ id, datum: "2027-01-05", beginn: "2027-01-05T10:00:00.000Z", dauer: anzahl * 2, anzahl, art: null })

it("merke ersetzt den laufenden Satz und behält die anderen", () => {
  expect(merke(merke([satz("a", 3)], satz("b", 1)), satz("b", 2))).toEqual([satz("a", 3), satz("b", 2)])
})
it("ohneGesendete behält Sätze, die seit dem Senden gewachsen sind", () => {
  expect(ohneGesendete([satz("a", 3), satz("b", 5)], [satz("a", 3), satz("b", 4)])).toEqual([satz("b", 5)])
})
it("ladeSaetze verwirft Kaputtes", () => {
  expect(ladeSaetze(JSON.stringify([satz("a", 3), { id: 1 }, null]))).toEqual([satz("a", 3)])
  expect(ladeSaetze("{")).toEqual([])
  expect(ladeSaetze(null)).toEqual([])
})
