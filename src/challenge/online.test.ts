import { describe, expect, it, vi } from "vitest"
import { abgleichen, fehlerText, gruppeAusAdresse, ladeKonto, platzieren, rufe, verbinde } from "./online"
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
  it("nimmt je Tag den größeren Wert und den früheren Start", () =>
    expect(
      verbinde(
        { start: "2027-01-02", tage: { "2027-01-02": 5, "2027-01-03": 1 } },
        { start: "2027-01-01", tage: { "2027-01-01": 1, "2027-01-03": 4 } }
      )
    ).toEqual({ start: "2027-01-01", tage: { "2027-01-01": 1, "2027-01-02": 5, "2027-01-03": 4 } }))
  it("kommt mit leeren Ständen zurecht", () => {
    const s = { start: "2027-01-01", tage: { "2027-01-01": 1 } }
    expect(verbinde({ start: null, tage: {} }, s)).toEqual(s)
    expect(verbinde(s, { start: null, tage: {} })).toEqual(s)
  })
})

it("abgleichen schickt nur Tage ab einer Woche zurück", async () => {
  const f = antwort(200, { name: "Bert", start: "2027-01-01", tage: {} })
  await abgleichen("C", { start: "2027-01-01", tage: { "2027-01-01": 1, "2027-01-20": 20 } }, "2027-01-21", f)
  const [, init] = f.mock.calls[0] as unknown as [string, RequestInit]
  expect(JSON.parse(init.body as string)).toEqual({ code: "C", neu: { "2027-01-20": 20 } })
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
