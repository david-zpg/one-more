import { describe, expect, it } from "vitest"
import { einladungAus, einladungsLink, gruppeZu, nurGruppe, standHeute } from "./gruppen"
import type { MeineGruppe } from "./gruppen"
import type { Zeile } from "./online"

const z = (name: string, mehr: Partial<Zeile> = {}): Zeile => ({
  name, gruppe: "januar", serie: 4, gesamt: 10, heute: false, ich: false, aus: null, tag: 2, ...mehr,
})
const g = (...namen: string[]): MeineGruppe => ({
  id: "1", name: "Team", einladung: "AAAA-BBBB-CCCC-DDDD", leitung: false,
  leute: namen.map((name) => ({ name, ich: false, leitung: false })),
  rekorde: { satz: null, tag: null, gemeinsam: null },
})

describe("Einladung", () => {
  it("liest den Code aus Link oder Eingabe", () => {
    expect(einladungAus(" aaaa-bbbb ")).toBe("aaaa-bbbb")
    expect(einladungAus("Mach mit: https://x.de/one-more/#gruppe=AAAA-BBBB")).toBe("AAAA-BBBB")
    expect(einladungAus("https://x.de/one-more/")).toBe("")
    expect(einladungAus("")).toBe("")
  })
  it("findet die Gruppe zu einem Code in jeder Schreibweise", () => {
    expect(gruppeZu([g()], "aaaabbbb cccc-dddd")?.id).toBe("1")
    expect(gruppeZu([g()], "AAAA")).toBeUndefined()
  })
  it("baut den Link so, dass der Code an keinen Server geht", () => {
    const link = einladungsLink("AAAA-BBBB", "https://x.de/one-more/")
    expect(link).toBe("https://x.de/one-more/#gruppe=AAAA-BBBB")
    expect(einladungAus(link)).toBe("AAAA-BBBB")
  })
})

it("nurGruppe zeigt nur Mitglieder, ohne Gruppe alle", () => {
  const alle = [z("Anna"), z("Bert"), z("Anna", { gruppe: "spaeter" })]
  expect(nurGruppe(alle, null)).toEqual(alle)
  expect(nurGruppe(alle, g("Anna")).map((x) => x.gruppe)).toEqual(["januar", "spaeter"])
})

describe("standHeute", () => {
  it("sagt je Mitglied, wie weit es heute ist, die Fertigen zuerst", () =>
    expect(
      standHeute([z("Anna"), z("Bert", { heute: true, tag: 5, serie: 5 }), z("Cleo", { aus: 3, serie: 2, tag: 0 }), z("Dora", { tag: 4 })], g("Anna", "Bert", "Cleo", "Dora"))
        .map((p) => [p.name, p.text, p.anteil])
    ).toEqual([
      ["Bert", "heute geschafft", 1],
      ["Dora", "heute 4 von 5", 0.8],
      ["Anna", "heute 2 von 5", 0.4],
      ["Cleo", "ausgeschieden an Tag 3", 0],
    ]))
  it("nimmt nach einem Neustart den neuen Versuch", () =>
    expect(standHeute([z("Anna", { aus: 3 }), z("Anna", { gruppe: "spaeter", serie: 0, tag: 0 })], g("Anna"))[0].text).toBe("heute 0 von 1"))
  it("zeigt auch, wer in der Rangliste noch fehlt", () =>
    expect(standHeute([], g("Anna"))).toEqual([{ name: "Anna", ich: false, leitung: false, text: "", anteil: 0 }]))
})
