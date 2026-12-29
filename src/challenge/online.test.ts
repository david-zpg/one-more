import { describe, expect, it, vi } from "vitest"
import { abgleichen, abstand, fehlerText, gesamtSumme, gruppeAusAdresse, gruppenziel, istWeg, ladeKonto, meldeAn, neuerCode, registriere, setzePasswort, platzieren, rufe, tagesstand, verbinde, zurufText, zurufWahl } from "./online"
import type { Zeile } from "./online"

const antwort = (status: number, body: unknown) =>
  vi.fn(() => Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status })))

describe("rufe", () => {
  it("schickt Angaben im Inhalt, nie in der Adresse", async () => {
    const f = antwort(200, "ABCD")
    expect(await rufe("beitreten", { gruppe: "g", spitzname: "Bert" }, f)).toBe("ABCD")
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/rest\/v1\/rpc\/beitreten$/)
    expect(JSON.parse(init.body as string)).toEqual({ gruppe: "g", spitzname: "Bert" })
  })
  it("versteht leere Antworten", async () =>
    expect(await rufe("loeschen", { code: "x" }, antwort(204, undefined))).toBeNull())
  it("meldet den Grund der Datenbank und fehlendes Netz", async () => {
    await expect(rufe("x", {}, antwort(400, { message: "name_vergeben" }))).rejects.toThrow("name_vergeben")
    await expect(rufe("x", {}, vi.fn(() => Promise.reject(new TypeError("Load failed"))))).rejects.toThrow("kein_netz")
    await expect(rufe("x", {}, vi.fn(() => Promise.resolve(new Response("<html>", { status: 502 }))))).rejects.toThrow("server")
  })
})

it("fehlerText erklärt bekannte und unbekannte Fehler", () => {
  expect(fehlerText(new Error("name_vergeben"))).toBe("Den Benutzernamen gibt es schon. Nimm einen anderen.")
  expect(fehlerText(new Error("sonstwas"))).toBe("Das hat nicht geklappt. Versuch es gleich noch mal.")
})

describe("verbinde", () => {
  it("nimmt je Tag den größeren Wert", () =>
    expect(
      verbinde(
        { start: "2027-01-01", tage: { "2027-01-02": 5, "2027-01-03": 1 } },
        { start: "2027-01-01", tage: { "2027-01-01": 1, "2027-01-03": 4 } }
      )
    ).toEqual({ start: "2027-01-01", tage: { "2027-01-01": 1, "2027-01-02": 5, "2027-01-03": 4 } }))
  it("hält sich an den Start des Kontos und lässt frühere Tage weg", () =>
    expect(
      verbinde(
        { start: "2027-01-01", tage: { "2027-01-01": 1, "2027-01-04": 2 } },
        { start: "2027-01-03", tage: { "2027-01-03": 1 } }
      )
    ).toEqual({ start: "2027-01-03", tage: { "2027-01-03": 1, "2027-01-04": 2 } }))
  it("kommt mit leeren Ständen zurecht", () => {
    const s = { start: "2027-01-01", tage: { "2027-01-01": 1 } }
    expect(verbinde({ start: null, tage: {} }, s)).toEqual(s)
    expect(verbinde(s, { start: null, tage: {} })).toEqual(s)
  })
})

it("abgleichen schickt alle Tage, auch lange zurückliegende", async () => {
  const f = antwort(200, { name: "Bert", start: "2027-01-01", tage: {} })
  await abgleichen("C", { start: "2027-01-01", tage: { "2027-01-01": 1, "2027-01-20": 20 } }, f)
  const [, init] = f.mock.calls[0] as unknown as [string, RequestInit]
  expect(JSON.parse(init.body as string)).toEqual({ code: "C", neu: { "2027-01-01": 1, "2027-01-20": 20 } })
})

describe("Konto", () => {
  const inhalt = (f: ReturnType<typeof antwort>) => JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string) as object
  it("registriert mit aufgeräumtem Namen und schickt die Einladung mit", async () => {
    const f = antwort(204, undefined)
    expect(await registriere("  Frau   Planke ", "probe-wort-1", "C", "E", f)).toEqual({ name: "Frau Planke", code: "C" })
    expect(inhalt(f)).toEqual({ benutzer: "Frau Planke", passwort: "probe-wort-1", code: "C", einladung: "E" })
  })
  it("übernimmt beim Anmelden den Namen aus dem Konto", async () =>
    expect(await meldeAn("bert", "probe-wort-1", "C", antwort(200, { name: "Bert" }))).toEqual({ name: "Bert", code: "C" }))
  it("macht aus einem gemeldeten Fehler einen richtigen", async () => {
    await expect(meldeAn("Bert", "x", "C", antwort(200, { fehler: "anmeldung_falsch" }))).rejects.toThrow("anmeldung_falsch")
    await expect(setzePasswort("C", "x", "probe-wort-1", antwort(200, { fehler: "zu_oft" }))).rejects.toThrow("zu_oft")
    expect(await setzePasswort("C", "", "probe-wort-1", antwort(200, {}))).toBeUndefined()
  })
  it("erklärt die Fehler verständlich", () => {
    for (const x of ["anmeldung_falsch", "zu_oft", "passwort_ungueltig", "name_unerlaubt", "anmeldung_zu"])
      expect(fehlerText(new Error(x)), x).not.toBe(fehlerText(new Error("sonstwas")))
  })
})

it("neuerCode ist jedes Mal anders und gut lesbar", () => {
  expect(neuerCode()).toMatch(/^[0-9A-F]{4}(-[0-9A-F]{4}){3}$/)
  expect(neuerCode()).not.toBe(neuerCode())
})

it("istWeg erkennt nur ein gelöschtes Konto, kein fehlendes Netz", () => {
  expect(istWeg(new Error("code_falsch"))).toBe(true)
  expect(istWeg(new Error("kein_netz"))).toBe(false)
})

it("gruppeAusAdresse liest den Einladungslink", () => {
  expect(gruppeAusAdresse("#gruppe=ABC123")).toBe("ABC123")
  expect(gruppeAusAdresse("")).toBe("")
})

it("ladeKonto verwirft kaputte Daten", () => {
  expect(ladeKonto('{"name":"Bert","code":"A"}')).toEqual({ name: "Bert", code: "A" })
  for (const t of [null, "{", "{}", '{"name":1,"code":"A"}']) expect(ladeKonto(t)).toBeNull()
})

it("platzieren sortiert, teilt Plätze bei Gleichstand und trennt die Gruppen", () => {
  const z = (name: string, serie: number, gesamt: number, gruppe: Zeile["gruppe"] = "januar"): Zeile => ({
    name, serie, gesamt, gruppe, heute: false, ich: false,
  })
  const alle = [z("Anna", 3, 6), z("Bert", 5, 9), z("Cleo", 5, 20), z("Dora", 9, 9, "spaeter")]
  expect(platzieren(alle, "januar", "serie").map((x) => [x.platz, x.name])).toEqual([[1, "Bert"], [1, "Cleo"], [1, "Anna"]])
  // Nach Anzahl sind alle vergleichbar, egal wann sie angefangen haben.
  expect(platzieren(alle, "januar", "gesamt").map((x) => [x.platz, x.name])).toEqual([[1, "Cleo"], [2, "Bert"], [2, "Dora"], [4, "Anna"]])
  expect(platzieren(alle, "spaeter", "serie")).toHaveLength(1)
})

it("gruppenziel ist immer das nächste, das noch nicht erreicht ist", () => {
  expect(gruppenziel(0)).toBe(1000)
  expect(gruppenziel(999)).toBe(1000)
  expect(gruppenziel(1000)).toBe(2500)
  expect(gruppenziel(6480)).toBe(10000)
  expect(gruppenziel(1_000_000)).toBe(2_000_000)
  expect(gruppenziel(2_300_000)).toBe(3_000_000)
})

it("zurufWahl bietet neue Zurufe erst an, wenn der Speicher sie kennt", () => {
  expect(zurufWahl(undefined)).toEqual(["💪", "🔥", "👏", "🚀"])
  expect(zurufWahl(8)).toHaveLength(8)
})

it("zurufText nennt höchstens drei Namen", () => {
  const z = (von: string, zuruf: number) => ({ von, zuruf })
  expect(zurufText([])).toBe("")
  expect(zurufText([z("Anna", 1)])).toBe("Anna 💪 feuert dich an.")
  expect(zurufText([z("Anna", 1), z("Bert", 2)])).toBe("Anna 💪 und Bert 🔥 feuern dich an.")
  expect(zurufText([z("A", 1), z("B", 2), z("C", 3), z("D", 4), z("E", 1)])).toBe("A 💪, B 🔥, C 👏 und 2 weitere feuern dich an.")
})

it("verbinde übernimmt frühere Versuche vom Konto", () => {
  const versuche = [{ start: "2027-01-01", aus: 3 }]
  expect(verbinde({ start: null, tage: {} }, { start: "2027-02-01", tage: {}, versuche })).toEqual({ start: "2027-02-01", tage: {}, versuche })
})

it("platzieren: Wer noch dabei ist, steht vor allen Ausgeschiedenen", () => {
  const z = (name: string, gruppe: "januar" | "spaeter", serie: number, aus: number | null) =>
    ({ name, gruppe, serie, aus, gesamt: 1, heute: false, ich: false })
  const platz = (alle: Zeile[], g: "januar" | "spaeter") => platzieren(alle, g, "serie").map((x) => [x.platz, x.name])
  // Start 1. Januar: Alle, die noch dabei sind, teilen sich Platz 1.
  expect(platz([z("A", "januar", 22, null), z("B", "januar", 23, null), z("C", "januar", 8, 9), z("D", "januar", 12, 13)], "januar"))
    .toEqual([[1, "B"], [1, "A"], [3, "D"], [4, "C"]])
  expect(platz([z("A", "spaeter", 5, null), z("B", "spaeter", 9, null), z("C", "spaeter", 30, 31)], "spaeter"))
    .toEqual([[1, "B"], [2, "A"], [3, "C"]])
})

it("gesamtSumme zählt jede Person nur einmal", () => {
  const z = (name: string, gesamt: number) => ({ name, gesamt }) as Zeile
  expect(gesamtSumme([z("A", 10), z("A", 10), z("B", 5)])).toBe(15)
})

describe("Rangliste nach Anzahl", () => {
  const z = (name: string, mehr: Partial<Zeile>): Zeile =>
    ({ name, gruppe: "januar", serie: 1, gesamt: 0, heute: false, ich: false, aus: null, ...mehr })
  it("zeigt Neugestartete nur einmal", () => {
    const alle = [z("A", { woche: 9, aus: 3 }), z("A", { woche: 9, gruppe: "spaeter" }), z("B", { woche: 12 })]
    expect(platzieren(alle, "januar", "woche").map((x) => [x.platz, x.name, x.aus])).toEqual([[1, "B", null], [2, "A", null]])
  })
  it("lässt weg, wer noch nichts hat, außer mich selbst", () => {
    const alle = [z("A", { tag: 0 }), z("B", { tag: 4 }), z("Ich", { tag: 0, ich: true })]
    expect(platzieren(alle, "januar", "tag").map((x) => x.name)).toEqual(["B", "Ich"])
  })
  it("abstand nennt Platz und was zum nächsten fehlt", () => {
    const alle = [z("A", { woche: 40 }), z("B", { woche: 28 }), z("Ich", { woche: 28, ich: true }), z("C", { woche: 5 })]
    expect(abstand(platzieren(alle, "januar", "woche"), "woche")).toBe("Du bist auf Platz 2. Noch 12 bis Platz 1.")
    expect(abstand(platzieren(alle.map((x) => ({ ...x, ich: x.name === "A" })), "januar", "woche"), "woche")).toBe("Du bist auf Platz 1.")
    expect(abstand(platzieren(alle.map((x) => ({ ...x, ich: false })), "januar", "woche"), "woche")).toBe("")
  })
  it("abstand beim Durchhalten: Ausgeschiedene holen nicht mehr auf", () => {
    const alle = [z("A", { serie: 9, gruppe: "spaeter" }), z("Ich", { serie: 8, gruppe: "spaeter", ich: true })]
    expect(abstand(platzieren(alle, "spaeter", "serie"), "serie")).toBe("Du bist auf Platz 2. Noch 1 Tag bis Platz 1.")
    expect(abstand(platzieren([alle[0], { ...alle[1], aus: 9 }], "spaeter", "serie"), "serie")).toBe("Du bist auf Platz 2.")
  })
})

it("tagesstand zeigt, wie weit jemand heute ist", () => {
  const z = (mehr: Partial<Zeile>) => ({ name: "A", gruppe: "januar", serie: 22, gesamt: 0, heute: false, ich: false, aus: null, tag: 14, ...mehr }) as Zeile
  expect(tagesstand(z({}))).toBe("heute 14 von 23")
  expect(tagesstand(z({ heute: true, serie: 23, tag: 23 }))).toBe("heute geschafft")
  expect(tagesstand(z({ aus: 23 }))).toBe("ausgeschieden an Tag 23")
  expect(tagesstand(z({ serie: 365 }))).toBe("alle 365 Tage geschafft")
  expect(tagesstand(z({ tag: undefined }))).toBe("")
})
