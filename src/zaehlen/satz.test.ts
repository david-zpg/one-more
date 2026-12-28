import { describe, expect, it } from "vitest"
import { ladeAnsage, naechsteNr, pauseSeit, sprecher, uhr, zusammenfassung } from "./satz"
import type { Letzter } from "./satz"

const letzter: Letzter = { datum: "2027-01-05", nr: 2, ende: 100_000, anzahl: 8, art: null }

describe("uhr", () => {
  it("zeigt Minuten und Sekunden", () => {
    expect(uhr(0)).toBe("0:00")
    expect(uhr(42_900)).toBe("0:42")
    expect(uhr(725_000)).toBe("12:05")
    expect(uhr(-5)).toBe("0:00")
  })
})

describe("naechsteNr", () => {
  it("zählt die Sätze des Tages weiter", () => {
    expect(naechsteNr("2027-01-05", 0, null)).toBe(1)
    expect(naechsteNr("2027-01-05", 3, null)).toBe(4)
  })
  it("kennt den letzten Satz auch, wenn er online noch fehlt", () =>
    expect(naechsteNr("2027-01-05", 1, letzter)).toBe(3))
  it("beginnt am nächsten Tag wieder bei eins", () => expect(naechsteNr("2027-01-06", 0, letzter)).toBe(1))
})

describe("pauseSeit", () => {
  it("läuft ab dem Ende des letzten Satzes, höchstens eine Stunde", () => {
    expect(pauseSeit(null, 0)).toBeNull()
    expect(pauseSeit(letzter, 160_000)).toBe(100_000)
    expect(pauseSeit(letzter, 100_000 + 3_600_000)).toBeNull()
  })
})

describe("zusammenfassung", () => {
  const reps = [1000, 4000, 7000, 11_000]
  it("nennt Dauer, Tempo, Pause, Vergleich und den Tag", () =>
    expect(zusammenfassung({ reps, nr: 3, pause: 65_000, davor: 3, tag: { heute: 14, ziel: 23 } })).toEqual([
      ["Satz heute", "Nummer 3"],
      ["Dauer", "0:10"],
      ["Tempo", "3,3 s je Liegestütz"],
      ["Pause davor", "1:05"],
      ["Zum Satz davor", "1 mehr"],
      ["Heute", "14 von 23, noch 9"],
    ]))
  it("lässt weg, was es nicht gibt", () =>
    expect(zusammenfassung({ reps: [500], nr: 1, pause: null, davor: null, tag: null })).toEqual([
      ["Satz heute", "Nummer 1"],
    ]))
  it("sagt, wenn die Stufe geschafft ist, und vergleicht in beide Richtungen", () => {
    const z = (davor: number) =>
      Object.fromEntries(zusammenfassung({ reps, nr: 2, pause: null, davor, tag: { heute: 25, ziel: 23 } }))
    expect(z(4)["Zum Satz davor"]).toBe("gleich viele")
    expect(z(9)["Zum Satz davor"]).toBe("5 weniger")
    expect(z(9).Heute).toBe("25 von 23, geschafft")
  })
})

describe("sprecher", () => {
  const bau = () => {
    const log: string[] = []
    let fertig = () => {}
    let t = 0
    const rep = sprecher(
      (text, ende) => {
        log.push(text)
        fertig = ende
      },
      () => log.push("piep"),
      () => t
    )
    return { log, rep, ende: () => fertig(), warte: (ms: number) => (t += ms) }
  }
  it("sagt jede Zahl an", () => {
    const s = bau()
    s.rep(1)
    s.ende()
    s.rep(2)
    expect(s.log).toEqual(["1", "2"])
  })
  it("piept, solange die Stimme noch spricht", () => {
    const s = bau()
    s.rep(121)
    s.rep(122)
    s.ende()
    s.rep(123)
    expect(s.log).toEqual(["121", "piep", "123"])
  })
  it("bleibt nicht stumm, wenn das Handy das Ende nicht meldet", () => {
    const s = bau()
    s.rep(1)
    s.warte(3000)
    s.rep(2)
    expect(s.log).toEqual(["1", "2"])
  })
})

describe("ladeAnsage", () => {
  it("nimmt den Piepton, wenn nichts Gültiges gespeichert ist", () => {
    expect(ladeAnsage(null)).toBe("ton")
    expect(ladeAnsage("quatsch")).toBe("ton")
    expect(ladeAnsage("stimme")).toBe("stimme")
  })
})
