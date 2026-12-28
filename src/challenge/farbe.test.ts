import { expect, it } from "vitest"
import { istDunkel, ladeFarbe } from "./farbe"

it("richtet sich nach dem Handy, solange nichts gewählt ist", () => {
  expect(istDunkel("handy", true)).toBe(true)
  expect(istDunkel("handy", false)).toBe(false)
})
it("die eigene Wahl geht vor", () => {
  expect(istDunkel("hell", true)).toBe(false)
  expect(istDunkel("dunkel", false)).toBe(true)
})
it("fällt bei unbekannten Angaben auf das Handy zurück", () => {
  expect(ladeFarbe("dunkel")).toBe("dunkel")
  expect(ladeFarbe("lila")).toBe("handy")
  expect(ladeFarbe(null)).toBe("handy")
})
