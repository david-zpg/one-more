import { expect, it } from "vitest"
import { bildInhalt } from "./bild"
import { lage, tagesListe } from "./tage"

const stand = (n: number, heuteZahl?: number) => {
  const tage = Object.fromEntries(tagesListe("2027-01-01", n).map((d, i) => [d, i + 1]))
  if (heuteZahl !== undefined) tage[tagesListe("2027-01-01", n)[n - 1]] = heuteZahl
  return { start: "2027-01-01", tage }
}

it("zeigt die heute geschaffte Stufe", () => {
  expect(bildInhalt(lage(stand(23), "2027-01-23"))).toEqual({
    titel: "Stufe 23 geschafft", text: "23 Tage in Folge, 276 Liegestütze insgesamt", stufe: 23, voll: true,
  })
  expect(bildInhalt(lage(stand(1), "2027-01-01"))).toEqual({
    titel: "Stufe 1 geschafft", text: "365 Tage, jeden Tag einer mehr", stufe: 1, voll: true,
  })
})
it("zeigt die Stufe von gestern, solange heute noch etwas fehlt", () => {
  expect(bildInhalt(lage(stand(3, 1), "2027-01-03"))).toEqual({
    titel: "Stufe 2 geschafft", text: "2 Tage in Folge, 4 Liegestütze insgesamt", stufe: 2, voll: true,
  })
})
it("lädt vor der ersten Stufe zum Mitmachen ein", () => {
  const dabei = { titel: "Ich bin dabei", stufe: 1, voll: false }
  expect(bildInhalt(lage({ start: null, tage: {} }, "2026-12-28"))).toEqual({ ...dabei, text: "Ab 1. Januar jeden Tag einer mehr" })
  expect(bildInhalt(lage({ start: "2027-03-01", tage: {} }, "2027-03-01"))).toEqual({ ...dabei, text: "365 Tage, jeden Tag einer mehr" })
})
it("feiert das ganze Jahr", () => {
  expect(bildInhalt(lage(stand(365), "2028-01-05"))).toEqual({
    titel: "365 Tage geschafft", text: "66.795 Liegestütze in einem Jahr", stufe: 365, voll: true,
  })
})
it("zeigt nach dem Ausscheiden, was geschafft wurde, oder nichts", () => {
  expect(bildInhalt(lage(stand(5), "2027-01-09"))).toEqual({
    titel: "5 Stufen geschafft", text: "15 Liegestütze insgesamt", stufe: 5, voll: true,
  })
  expect(bildInhalt(lage(stand(1), "2027-01-09"))?.titel).toBe("1 Stufe geschafft")
  expect(bildInhalt(lage({ start: "2027-01-01", tage: {} }, "2027-01-09"))).toBeNull()
})
