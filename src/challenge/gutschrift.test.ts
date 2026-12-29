import { expect, it } from "vitest"
import { abzeichen } from "./abzeichen"
import { auswahlText, gutText } from "./gutschrift"
import { monate } from "./kalender"
import { tagesstand, verbinde } from "./online"
import { tagText } from "./statistik"
import { lade, lage, neuStart, plusEins } from "./tage"
import type { Stand } from "./tage"

const S: Stand = { start: "2027-01-01", tage: { "2027-01-01": 1, "2027-01-02": 2, "2027-01-04": 4 }, gutschriften: ["2027-01-03"] }

it("lage zählt einen gutgeschriebenen Tag als geschafft, aber ohne Liegestütze", () => {
  expect(lage(S, "2027-01-05")).toMatchObject({ phase: "laeuft", tag: 5, noch: 5, serie: 4, gesamt: 7, geschafft: [true, true, true, true, false] })
  expect(lage({ ...S, gutschriften: undefined }, "2027-01-05")).toMatchObject({ phase: "aus", tag: 3 })
  expect(lage({ ...S, gutschriften: ["2027-01-02"] }, "2027-01-05")).toMatchObject({ phase: "aus", tag: 3 })
})

it("Gutschriften überstehen Zählen, Speichern, Abgleich und Neustart", () => {
  expect(plusEins(S, "2027-01-05").gutschriften).toEqual(["2027-01-03"])
  expect(lade(JSON.stringify(S))).toEqual(S)
  expect(lade(JSON.stringify({ ...S, gutschriften: ["x", 3] })).gutschriften).toBeUndefined()
  expect(verbinde({ ...S, gutschriften: undefined }, S).gutschriften).toEqual(["2027-01-03"])
  // Zurückgenommen: Der Online-Stand gilt.
  expect(verbinde(S, { ...S, gutschriften: [] }).gutschriften).toBeUndefined()
  expect(neuStart(S, "2027-01-09")).toMatchObject({ start: "2027-01-09", gutschriften: ["2027-01-03"], versuche: [{ start: "2027-01-01", aus: 5 }] })
})

it("Kalender und Tagestext zeigen die Gutschrift", () => {
  const tag = monate(S, "2027-01-05")[0].tage.find((t) => t.datum === "2027-01-03")
  expect(tag?.art).toBe("ja")
  expect(tagText(S, "2027-01-03", "2027-01-05", {})).toBe("Gutgeschrieben, 0 von 3 Liegestützen")
})

it("Abzeichen rechnen mit dem gutgeschriebenen Tag", () => {
  const alle = abzeichen(lage(S, "2027-01-05"), {}, S)
  expect(alle.find((a) => a.id === "serie7")!.ist).toBe(4)
})

it("Rangliste nennt gutgeschriebene Tage", () => {
  const z = { name: "Bert", gruppe: "januar" as const, serie: 4, gesamt: 7, heute: true, ich: false }
  expect(gutText(undefined)).toBe("")
  expect(gutText([])).toBe("")
  expect(gutText([14])).toBe("Tag 14 gutgeschrieben")
  expect(gutText([3, 14])).toBe("Tag 3 und 14 gutgeschrieben")
  expect(gutText([1, 3, 14])).toBe("3 Tage gutgeschrieben")
  expect(tagesstand({ ...z, gut: [14] })).toBe("heute geschafft")
})

it("auswahlText erklärt, was die Gutschrift bewirkt", () => {
  expect(auswahlText({ datum: "2027-01-14", tag: 14, anzahl: 3, art: "luecke" })).toBe("Tag 14 (14.1.), 3 von 14 gezählt")
  expect(auswahlText({ datum: "2027-01-01", tag: 1, anzahl: 0, art: "start" })).toBe("Einen Tag früher anfangen (1.1.)")
  expect(auswahlText({ datum: "2027-01-14", tag: 14, anzahl: 0, art: "zurueck" })).toBe("Tag 14 (14.1.), Neustart wird rückgängig gemacht")
})
