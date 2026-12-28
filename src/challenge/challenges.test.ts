import { describe, expect, it } from "vitest"
import { ladeBest, lauf, platzierteBeste, verbindeBest, wertText } from "./challenges"

const S = 1000
describe("lauf", () => {
  it("startet erst mit dem ersten gezählten Liegestütz", () =>
    expect(lauf("minute", null, [], 99 * S)).toMatchObject({ fertig: false, wert: null }))
  it("60 Sekunden: zählt nur, was in der Minute liegt", () => {
    expect(lauf("minute", 0, [2 * S, 4 * S], 30 * S)).toMatchObject({ fertig: false, wert: 2, anteil: 0.5 })
    expect(lauf("minute", 0, [2 * S, 60 * S, 60.1 * S], 61 * S)).toMatchObject({ fertig: true, wert: 2 })
  })
  it("Ohne Pause: endet nach fünf Sekunden ohne Liegestütz", () => {
    expect(lauf("pausenlos", 0, [2 * S, 6 * S], 10.9 * S)).toMatchObject({ fertig: false, wert: 2 })
    expect(lauf("pausenlos", 0, [2 * S, 6 * S], 11 * S)).toMatchObject({ fertig: true, wert: 2 })
  })
  it("Auf Zeit: gibt erst ein Ergebnis, wenn alle geschafft sind, in Zehntelsekunden", () => {
    const reps = Array.from({ length: 50 }, (_, i) => (i + 1) * 1520)
    expect(lauf("zeit50", 0, reps.slice(0, 49), 75 * S)).toMatchObject({ fertig: false, wert: null })
    expect(lauf("zeit50", 0, reps, 76 * S)).toMatchObject({ fertig: true, wert: 760 })
    expect(lauf("zeit100", 0, reps, 76 * S)).toMatchObject({ fertig: false, wert: null, anteil: 0.5 })
  })
})

it("verbindeBest nimmt bei Zeiten die kürzere, sonst die größere Zahl", () =>
  expect(verbindeBest({ minute: 30, zeit50: 900, satz: 12 }, { minute: 28, zeit50: 850, pausenlos: 40 })).toEqual({
    minute: 30, zeit50: 850, satz: 12, pausenlos: 40,
  }))

it("ladeBest verwirft kaputte Angaben", () => {
  expect(ladeBest('{"minute":30,"quatsch":5,"zeit50":-1,"satz":"x"}')).toEqual({ minute: 30 })
  expect(ladeBest("{kaputt")).toEqual({})
  expect(ladeBest(null)).toEqual({})
})

it("wertText schreibt Zeiten als Minuten und Sekunden", () => {
  expect(wertText("minute", 31)).toBe("31")
  expect(wertText("zeit50", 760)).toBe("1:16,0")
  expect(wertText("zeit100", 2005)).toBe("3:20,5")
})

it("platzierteBeste ordnet je Challenge und teilt Plätze", () => {
  const z = (name: string, art: "zeit50" | "minute", wert: number) => ({ name, art, wert, ich: false })
  const alle = [z("A", "zeit50", 900), z("B", "zeit50", 800), z("C", "zeit50", 900), z("D", "minute", 40), z("E", "minute", 50)]
  expect(platzierteBeste(alle, "zeit50").map((x) => [x.platz, x.name])).toEqual([[1, "B"], [2, "A"], [2, "C"]])
  expect(platzierteBeste(alle, "minute").map((x) => x.name)).toEqual(["E", "D"])
})
