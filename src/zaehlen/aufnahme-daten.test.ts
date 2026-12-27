import { describe, expect, it } from "vitest"
import { plankFrame } from "../features/rep-counter/domain/testing/plank-frame"
import { auswerten, pruefeAufnahme } from "./aufnahme-daten"
import type { Aufnahme } from "./aufnahme-daten"

const REP = [0, 0, 0, 0, 0.2, 0.4, 0.6, 0.6, 0.6, 0.6, 0.6, 0.4, 0.2, 0, 0, 0, 0, 0]
const gueltig: Aufnahme = {
  echt: 2,
  art: "liegestuetz",
  notiz: "",
  frames: [...REP, ...REP].map((depth, i) => plankFrame({ depth, t: i * 50 })),
}

describe("pruefeAufnahme", () => {
  it("nimmt eine gültige Aufnahme an", () => expect(pruefeAufnahme(gueltig)).toEqual(gueltig))
  it("nimmt eine Aufnahme an, deren echte Zahl noch fehlt", () =>
    expect(pruefeAufnahme({ ...gueltig, echt: null })?.echt).toBeNull())
  it.each([
    ["null", null],
    ["ohne frames", { ...gueltig, frames: undefined }],
    ["negative Anzahl", { ...gueltig, echt: -1 }],
    ["krumme Anzahl", { ...gueltig, echt: 1.5 }],
    ["unbekannte Art", { ...gueltig, art: "x" }],
    ["kaputtes Bild", { ...gueltig, frames: [{ t: "0", landmarks: [] }] }],
  ])("lehnt ab: %s", (_name, x) => expect(pruefeAufnahme(x)).toBeNull())
})

describe("auswerten", () => {
  it("vergleicht gezählt mit echt", () =>
    expect(auswerten(gueltig)).toEqual({ gezaehlt: 2, echt: 2, abweichung: 0 }))
  it("hat ohne echte Zahl keine Abweichung", () =>
    expect(auswerten({ ...gueltig, echt: null })).toEqual({ gezaehlt: 2, echt: null, abweichung: null }))
  it("nennt zu wenig gezählte als negative Abweichung", () =>
    expect(auswerten({ ...gueltig, echt: 3 }).abweichung).toBe(-1))
})
