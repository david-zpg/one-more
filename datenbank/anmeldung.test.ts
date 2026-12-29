import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto"
import { beforeEach, describe, expect, it } from "vitest"

const SQL = readFileSync("datenbank/schema.sql", "utf8").replaceAll("HIER_GRUPPENCODE", "TESTGRUPPE")
let db: PGlite
async function app<T>(fn: string, ...args: unknown[]): Promise<T> {
  await db.exec("set role anon")
  try {
    const r = await db.query<{ e: T }>(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as e`, args)
    return r.rows[0].e
  } finally {
    await db.exec("reset role")
  }
}
const neuerCode = () => crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()
const PW = "probe-wort-1"
const dazu = async (name: string, passwort = PW, einladung = "", code = neuerCode()) => {
  await app("registrieren", name, passwort, code, einladung)
  return code
}
const rein = async (name: string, passwort = PW) => {
  const code = neuerCode()
  return { code, ...(await app<{ name?: string; fehler?: string }>("anmelden", name, passwort, code)) }
}
const wer = async (code: string) => (await app<{ name: string; passwort: boolean }>("abgleich", code, "{}")).name
type Verwaltung = { offen: boolean; leute: { name: string; ich: boolean; seit: string; gesamt: number }[] }

let a: string, b: string
beforeEach(async () => {
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec("create role anon; create role authenticated;")
  await db.exec(SQL)
  await db.exec("create or replace function privat.heute() returns date language sql as $$ select date '2027-01-03' $$")
  a = await dazu("Anna"); b = await dazu("Bert")
  await db.exec("insert into privat.postfach select id from privat.personen where name = 'Anna'")
}, 60_000)

describe("registrieren", () => {
  it("braucht nur Benutzername und Passwort, dann steht man in der Rangliste", async () => {
    expect(await wer(b)).toBe("Bert")
    expect((await app<{ name: string }[]>("rangliste", a)).map((z) => z.name)).toEqual(["Anna", "Bert"])
    expect(await app("gruppen", b)).toEqual([])
  })
  it("nimmt mit einer Einladung gleich in die Gruppe auf, der alte allgemeine Code stört nicht", async () => {
    await app("gruppe_erstellen", a, crypto.randomUUID(), "Team")
    const [g] = await app<{ einladung: string }[]>("gruppen", a)
    expect(await app("gruppen", await dazu("Cleo", PW, g.einladung))).toHaveLength(1)
    expect(await app("gruppen", await dazu("Dora", PW, "testgruppe"))).toEqual([])
    await expect(dazu("Emil", PW, "0000-0000-0000-0000")).rejects.toThrow("einladung_falsch")
  })
  it("lehnt vergebene Namen sowie zu kurze und zu lange Passwörter ab", async () => {
    await expect(dazu("bERT")).rejects.toThrow("name_vergeben")
    for (const p of ["", "1234567", "ä".repeat(40)]) await expect(dazu("Cleo", p)).rejects.toThrow("passwort_ungueltig")
  })
  it("lässt sich wiederholen, falls die Antwort verloren ging, aber nicht zum späteren Ändern nutzen", async () => {
    await dazu("Bert", PW, "", b)
    await db.exec("update privat.personen set angelegt = now() - interval '2 hours'")
    await expect(dazu("Bert2", "anderes-wort", "", b)).rejects.toThrow("code_falsch")
    expect((await rein("Bert")).name).toBe("Bert")
  })
  it("speichert das Passwort nur verschlüsselt", async () => {
    const r = await db.query<{ passwort: string }>("select passwort from privat.personen")
    expect(r.rows.every((x) => x.passwort.startsWith("$2a$") && !x.passwort.includes(PW))).toBe(true)
    expect(r.rows[0].passwort).not.toBe(r.rows[1].passwort)
  })
  it("sperrt Schimpfwörter und amtliche Namen, aber keine normalen Namen", async () => {
    for (const n of ["Hitler", "Arschloch 7", "F.u.c.k", "Hur3nsohn", "fuuuuck", "Nazi88", "Admin", "One More", "Der Arsch"])
      await expect(dazu(n), n).rejects.toThrow("name_unerlaubt")
    for (const n of ["Marschall", "Ignazio", "Nigeria", "Essex", "Administrada", "Moritz 88"]) await dazu(n)
  }, 20_000)
  it("gilt der Filter auch für Gruppen und Challenges", async () => {
    await expect(app("gruppe_erstellen", b, crypto.randomUUID(), "Hurensohn")).rejects.toThrow("name_unerlaubt")
    const neu = { id: crypto.randomUUID(), name: "Hurensohn", art: "meiste", ziel: 1, plus: 0, start: "2027-01-03", tage: 3, max: null }
    await expect(app("erstellen", b, JSON.stringify(neu))).rejects.toThrow("name_unerlaubt")
  })
})

describe("anmelden", () => {
  it("geht mit Benutzername und Passwort auf mehreren Handys zugleich", async () => {
    const zweites = await rein(" bert ")
    expect(zweites).toMatchObject({ name: "Bert" })
    expect(await wer(zweites.code)).toBe("Bert")
    expect(await wer(b)).toBe("Bert")
  })
  it("verrät nicht, ob Name oder Passwort falsch war", async () => {
    expect(await rein("Bert", "falsches-wort")).toMatchObject({ fehler: "anmeldung_falsch" })
    expect(await rein("Niemand")).toMatchObject({ fehler: "anmeldung_falsch" })
    await expect(wer((await rein("Bert", "falsches-wort")).code)).rejects.toThrow("code_falsch")
  })
  it("macht nach zehn falschen Versuchen eine Viertelstunde Pause, nur für diesen Namen", async () => {
    for (let i = 0; i < 10; i++) await rein("Bert", "falsches-wort")
    expect(await rein("Bert")).toMatchObject({ fehler: "zu_oft" })
    expect(await rein("Anna")).toMatchObject({ name: "Anna" })
    expect(await wer(b)).toBe("Bert")
    await db.exec("update privat.fehlversuche set wann = wann - interval '16 minutes'")
    expect(await rein("Bert")).toMatchObject({ name: "Bert" })
  }, 20_000)
  it("behält höchstens zehn Handys je Person", async () => {
    const codes: string[] = []
    for (let i = 0; i < 12; i++) codes.push((await rein("Bert")).code)
    await expect(wer(codes[0])).rejects.toThrow("code_falsch")
    expect(await wer(codes[11])).toBe("Bert")
  }, 20_000)
})

describe("passwort_setzen", () => {
  it("verlangt das alte Passwort und meldet andere Handys ab", async () => {
    const zweites = (await rein("Bert")).code
    expect(await app("passwort_setzen", zweites, "falsch-falsch", "neues-wort-1")).toMatchObject({ fehler: "anmeldung_falsch" })
    expect(await app("passwort_setzen", zweites, PW, "neues-wort-1")).toEqual({})
    expect(await wer(zweites)).toBe("Bert")
    await expect(wer(b)).rejects.toThrow("code_falsch")
    expect(await rein("Bert")).toMatchObject({ fehler: "anmeldung_falsch" })
    expect(await rein("Bert", "neues-wort-1")).toMatchObject({ name: "Bert" })
    await expect(app("passwort_setzen", zweites, "neues-wort-1", "kurz")).rejects.toThrow("passwort_ungueltig")
  })
  it("geht bei alten Konten ohne Passwort einfach so", async () => {
    const alt = neuerCode()
    await app("beitreten", "TESTGRUPPE", "Altes Konto", alt)
    expect(await app("abgleich", alt, "{}")).toMatchObject({ passwort: false })
    expect(await rein("Altes Konto", "")).toMatchObject({ fehler: "anmeldung_falsch" })
    expect(await app("passwort_setzen", alt, "", PW)).toEqual({})
    expect(await app("abgleich", alt, "{}")).toMatchObject({ passwort: true })
    expect(await rein("Altes Konto")).toMatchObject({ name: "Altes Konto" })
  })
})

describe("Verwaltung", () => {
  const tu = (code: string, wen: string, was: string, wert = "") => app<string | null>("benutzer_verwalten", code, wen, was, wert)
  it("zeigt nur der zuständigen Person alle Konten", async () => {
    const v = await app<Verwaltung>("verwaltung", a)
    expect(v.offen).toBe(true)
    expect(v.leute).toMatchObject([{ name: "Anna", ich: true, gesamt: 0 }, { name: "Bert", ich: false }])
    await expect(app("verwaltung", b)).rejects.toThrow("nicht_erlaubt")
    for (const was of ["entfernen", "umbenennen", "passwort"]) await expect(tu(b, "Anna", was, "Neu")).rejects.toThrow("nicht_erlaubt")
    await expect(app("anmeldung_schalten", b, false)).rejects.toThrow("nicht_erlaubt")
  })
  it("schließt und öffnet die Anmeldung, wer dabei ist, kommt weiter rein", async () => {
    await app("anmeldung_schalten", a, false)
    expect((await app<Verwaltung>("verwaltung", a)).offen).toBe(false)
    await expect(dazu("Cleo")).rejects.toThrow("anmeldung_zu")
    await expect(app("beitreten", "TESTGRUPPE", "Cleo", neuerCode())).rejects.toThrow("anmeldung_zu")
    expect(await rein("Bert")).toMatchObject({ name: "Bert" })
    await app("anmeldung_schalten", a, true)
    await dazu("Cleo")
  })
  it("entfernt ein Konto mit allen Zugängen, aber nicht das eigene", async () => {
    const zweites = (await rein("Bert")).code
    await tu(a, "bert", "entfernen")
    await expect(wer(b)).rejects.toThrow("code_falsch")
    await expect(wer(zweites)).rejects.toThrow("code_falsch")
    await expect(tu(a, "Anna", "entfernen")).rejects.toThrow("nicht_erlaubt")
    await expect(tu(a, "Bert", "entfernen")).rejects.toThrow("name_unbekannt")
  })
  it("benennt um und behält alles andere", async () => {
    await tu(a, "Bert", "umbenennen", "Berta")
    expect(await wer(b)).toBe("Berta")
    await expect(tu(a, "Berta", "umbenennen", "Anna")).rejects.toThrow("name_vergeben")
    await expect(tu(a, "Berta", "umbenennen", "x")).rejects.toThrow("name_ungueltig")
    await expect(tu(a, "Berta", "quatsch")).rejects.toThrow("angaben_falsch")
  })
  it("vergibt ein neues Passwort, wenn jemand seins vergessen hat", async () => {
    const neu = (await tu(a, "Bert", "passwort"))!
    expect(neu).toMatch(/^[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}$/)
    expect(await rein("Bert")).toMatchObject({ fehler: "anmeldung_falsch" })
    expect(await rein("Bert", neu)).toMatchObject({ name: "Bert" })
    expect(await wer(b)).toBe("Bert")
  })
})

it("versteckt Zugänge und Fehlversuche", async () => {
  await db.exec("set role anon")
  for (const t of ["zugaenge", "fehlversuche"]) await expect(db.query(`select * from privat.${t}`)).rejects.toThrow("permission denied")
  await db.exec("reset role")
})
