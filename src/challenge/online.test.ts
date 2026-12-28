import { describe, expect, it, vi } from "vitest"
import { abgleichen, fehlerText, gruppeAusAdresse, gruppenziel, istWeg, ladeKonto, neuerCode, platzieren, rufe, verbinde, zurufText } from "./online"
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
  expect(fehlerText(new Error("name_vergeben"))).toBe("Den Spitznamen gibt es schon. Nimm einen anderen.")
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
  expect(platzieren(alle, "januar", "serie").map((x) => [x.platz, x.name])).toEqual([[1, "Bert"], [1, "Cleo"], [3, "Anna"]])
  expect(platzieren(alle, "januar", "gesamt").map((x) => x.name)).toEqual(["Cleo", "Bert", "Anna"])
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

it("zurufText nennt höchstens drei Namen", () => {
  const z = (von: string, zuruf: number) => ({ von, zuruf })
  expect(zurufText([])).toBe("")
  expect(zurufText([z("Anna", 1)])).toBe("Anna 💪 feuert dich an.")
  expect(zurufText([z("Anna", 1), z("Bert", 2)])).toBe("Anna 💪 und Bert 🔥 feuern dich an.")
  expect(zurufText([z("A", 1), z("B", 2), z("C", 3), z("D", 4), z("E", 1)])).toBe("A 💪, B 🔥, C 👏 und 2 weitere feuern dich an.")
})
