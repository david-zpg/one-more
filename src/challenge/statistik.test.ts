import { describe, expect, it } from "vitest"
import { dauerText, mitOffenen, statistik, tagText, wochen } from "./statistik"
import { tagesListe } from "./tage"
import type { Satz } from "./saetze"

/** Ab dem 1. Januar 2027 (Freitag) jeden Tag genau das Ziel. */
const bis = (n: number) => ({
  start: "2027-01-01",
  tage: Object.fromEntries(tagesListe("2027-01-01", n).map((d, i) => [d, i + 1])),
})
const satz = (datum: string, dauer: number): Satz => ({ id: datum + dauer, datum, beginn: `${datum}T10:00:00Z`, dauer, anzahl: 5, art: null })

it("mitOffenen zählt Sätze vom Handy dazu, die noch nicht online sind", () => {
  const online = { "2027-01-05": { saetze: 2, dauer: 60 } }
  expect(mitOffenen(online, [satz("2027-01-05", 10), satz("2027-01-06", 7)])).toEqual({
    "2027-01-05": { saetze: 3, dauer: 70 },
    "2027-01-06": { saetze: 1, dauer: 7 },
  })
  expect(online["2027-01-05"].saetze).toBe(2)
})

it("dauerText", () => {
  expect([0, 45, 60, 80, 3599, 3600, 7500].map(dauerText)).toEqual(["0 s", "45 s", "1 min", "1 min 20 s", "59 min 59 s", "1 h", "2 h 5 min"])
})

describe("wochen", () => {
  it("beginnt montags mit der ersten eigenen Woche", () => {
    // 1. bis 3. Januar: 1+2+3, 4. bis 10. Januar: 4 bis 10, dann 11 und 12.
    expect(wochen(bis(12), "2027-01-12")).toEqual([
      { montag: "2026-12-28", summe: 6 },
      { montag: "2027-01-04", summe: 49 },
      { montag: "2027-01-11", summe: 23 },
    ])
  })
  it("zeigt höchstens acht Wochen", () => {
    const w = wochen(bis(100), "2027-04-10")
    expect(w).toHaveLength(8)
    expect(w.at(-1)!.montag).toBe("2027-04-05")
  })
  it("ist vor dem Start leer", () => expect(wochen({ start: null, tage: {} }, "2026-12-28")).toEqual([]))
})

describe("statistik", () => {
  it("rechnet Schnitt nur über fertige Tage", () => {
    expect(statistik({ ...bis(4), tage: { ...bis(4).tage, "2027-01-04": 0 } }, "2027-01-04").schnitt).toBe(2)
    expect(statistik(bis(1), "2027-01-01").schnitt).toBeNull()
  })
  it("zählt frühere Versuche mit", () => {
    const s = { start: "2027-01-04", tage: { "2027-01-01": 6, "2027-01-04": 3 }, versuche: [{ start: "2027-01-01", aus: 2 }] }
    expect(statistik(s, "2027-01-05").schnitt).toBe(2.3)
  })
  it("nennt, was bis zum Ziel fehlt", () => {
    expect(statistik({ start: null, tage: {} }, "2026-12-28").noch).toEqual({ tage: 365, anzahl: 66795 })
    // Tag 364, 100 geschafft: es fehlen 264 und die 365 von morgen.
    const s = { ...bis(364), tage: { ...bis(364).tage, "2027-12-30": 100 } }
    expect(statistik(s, "2027-12-30").noch).toEqual({ tage: 2, anzahl: 629 })
    expect(statistik(bis(364), "2027-12-30").noch).toEqual({ tage: 1, anzahl: 365 })
    expect(statistik(bis(365), "2027-12-31").noch).toEqual({ tage: 0, anzahl: 0 })
    expect(statistik(bis(3), "2027-01-09").noch).toBeNull()
  })
  it("vergleicht mit der letzten Woche bis zum selben Wochentag", () => {
    // Dienstag, 19.: 18 + 19; Vorwoche bis Dienstag: 11 + 12.
    expect(statistik(bis(19), "2027-01-19").woche).toEqual({ jetzt: 37, davor: 23, tag: "Dienstag" })
    // Die erste Woche war nicht vollständig.
    expect(statistik(bis(5), "2027-01-05").woche).toEqual({ jetzt: 9, davor: null, tag: "Dienstag" })
  })
})

it("tagText beschreibt einen Kalendertag", () => {
  const s = bis(3)
  const t = { "2027-01-02": { saetze: 2, dauer: 80 } }
  expect(tagText(s, "2027-01-02", "2027-01-03", t)).toBe("2 von 2 Liegestützen in 2 Sätzen, 1 min 20 s")
  expect(tagText(s, "2027-01-03", "2027-01-03", {})).toBe("3 von 3 Liegestützen")
  expect(tagText(s, "2027-01-05", "2027-01-03", {})).toBe("Ziel: 5 Liegestütze")
  expect(tagText({ start: null, tage: {} }, "2027-01-01", "2026-12-28", {})).toBe("Ziel: 1 Liegestütz")
  expect(tagText({ ...s, tage: { "2027-01-01": 0 } }, "2027-01-01", "2027-01-03", {})).toBe("0 von 1 Liegestütz")
})

it("tagText nennt nach dem Ausscheiden kein Ziel mehr", () => {
  const s = { start: "2027-01-01", tage: { "2027-01-01": 1, "2027-01-03": 1, "2027-01-04": 6 } }
  expect(tagText(s, "2027-01-02", "2027-01-05", {})).toBe("0 von 2 Liegestützen")
  expect(tagText(s, "2027-01-03", "2027-01-05", {})).toBe("1 Liegestütz, nicht mehr in der Wertung")
  expect(tagText(s, "2027-01-06", "2027-01-05", {})).toBe("Nicht mehr in der Wertung")
})
