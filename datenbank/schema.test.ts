import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { beforeEach, describe, expect, it } from "vitest"

const SQL = readFileSync("datenbank/schema.sql", "utf8").replace("HIER_GRUPPENCODE", "TESTGRUPPE")
let db: PGlite

const heute = (d: string) =>
  db.exec(`create or replace function privat.heute() returns date language sql as $$ select date '${d}' $$`)
/** Ruft eine Funktion mit den Rechten der App auf. */
async function app<T>(fn: string, ...args: unknown[]): Promise<T> {
  await db.exec("set role anon")
  try {
    const r = await db.query<{ e: T }>(
      `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as e`, args)
    return r.rows[0].e
  } finally {
    await db.exec("reset role")
  }
}
type Stand = { name: string; start: string | null; tage: Record<string, number> }
type Zeile = { name: string; gruppe: string; serie: number; gesamt: number; heute: boolean; ich: boolean }
const dazu = (name: string) => app<string>("beitreten", "testgruppe", name)
const abgleich = (code: string, tage: object = {}) => app<Stand>("abgleich", code, JSON.stringify(tage))

beforeEach(async () => {
  db = new PGlite()
  await db.exec("create role anon; create role authenticated;")
  await db.exec(SQL)
  await heute("2027-01-03")
}, 60_000)

describe("beitreten", () => {
  it("gibt einen Code zurück, mit dem man seinen Stand bekommt", async () => {
    const code = await dazu("  Frau  Planke ")
    expect(code).toMatch(/^[0-9A-F]{4}(-[0-9A-F]{4}){3}$/)
    expect(await abgleich(code)).toEqual({ name: "Frau Planke", start: null, tage: {} })
    expect((await abgleich(code.toLowerCase().replaceAll("-", " "))).name).toBe("Frau Planke")
  })
  it("vergibt jeden Namen nur einmal, auch bei anderer Schreibweise", async () => {
    await dazu("Eisenbert")
    await expect(dazu("eisenBERT")).rejects.toThrow("name_vergeben")
  })
  it("lehnt falsche Gruppen und unpassende Namen ab", async () => {
    await expect(app("beitreten", "falsch", "Bert")).rejects.toThrow("gruppe_falsch")
    for (const n of ["", "a", "x".repeat(21), "a\nb", "<b>x</b>"])
      await expect(dazu(n)).rejects.toThrow("name_ungueltig")
  })
})

describe("abgleich", () => {
  it("behält je Tag den größeren Wert und setzt den Start", async () => {
    const c = await dazu("Bert")
    await abgleich(c, { "2027-01-02": 5, "2027-01-03": 1 })
    expect(await abgleich(c, { "2027-01-02": 2, "2027-01-03": 4 })).toEqual({
      name: "Bert", start: "2027-01-02", tage: { "2027-01-02": 5, "2027-01-03": 4 },
    })
  })
  it("ignoriert unmögliche Angaben", async () => {
    const c = await dazu("Bert")
    await heute("2027-02-01")
    const s = await abgleich(c, {
      "2026-12-31": 5, "2027-02-02": 5, "2027-01-20": 5, "2027-02-01": -3, "2027-01-31": 99999, "2027-01-30": "x", quatsch: 1,
    })
    expect(s).toMatchObject({ start: null, tage: {} })
  })
  it("verlangt einen gültigen Code", async () => {
    await expect(abgleich("0000-0000-0000-0000")).rejects.toThrow("code_falsch")
  })
})

describe("rangliste", () => {
  it("rechnet Serie, Gesamt und Gruppe wie die App", async () => {
    const a = await dazu("Anna")
    const b = await dazu("Bert")
    const c = await dazu("Cleo")
    await dazu("Dora")
    await abgleich(a, { "2027-01-01": 1, "2027-01-02": 2, "2027-01-03": 3 })
    await abgleich(b, { "2027-01-01": 9, "2027-01-02": 1, "2027-01-03": 1 })
    await abgleich(c, { "2027-01-02": 1 })
    const r = await app<Zeile[]>("rangliste", a)
    expect(Object.fromEntries(r.map((z) => [z.name, [z.gruppe, z.serie, z.gesamt, z.heute, z.ich]]))).toEqual({
      Anna: ["januar", 3, 6, true, true],
      Bert: ["januar", 0, 11, false, false],
      Cleo: ["spaeter", 1, 1, false, false],
      Dora: ["spaeter", 0, 0, false, false],
    })
  })
  it("führt bis zum 1. Januar alle Angemeldeten in der ersten Liste", async () => {
    await heute("2026-12-30")
    const a = await dazu("Anna")
    expect((await app<Zeile[]>("rangliste", a))[0].gruppe).toBe("januar")
  })
  it("ist ohne Code nicht zu sehen", async () => {
    await expect(app("rangliste", "x")).rejects.toThrow("code_falsch")
  })
})

it("loeschen entfernt Person und Tage, der Name wird frei", async () => {
  const c = await dazu("Bert")
  await abgleich(c, { "2027-01-03": 1 })
  await app("loeschen", c)
  await expect(abgleich(c)).rejects.toThrow("code_falsch")
  expect((await db.query("select * from privat.tage")).rows).toEqual([])
  await dazu("Bert")
})

it("die App kommt nur über die vier Funktionen an die Daten", async () => {
  await dazu("Bert")
  await db.exec("set role anon")
  await expect(db.query("select * from privat.personen")).rejects.toThrow("permission denied")
  await expect(db.query("select privat.wer('x')")).rejects.toThrow("permission denied")
  await db.exec("reset role")
  const klar = await db.query<{ code_hash: string }>("select code_hash from privat.personen")
  expect(klar.rows[0].code_hash).toHaveLength(64)
})

it("lässt sich ein zweites Mal ausführen, ohne Daten zu verlieren", async () => {
  const c = await dazu("Bert")
  await db.exec(SQL)
  await heute("2027-01-03")
  expect((await abgleich(c)).name).toBe("Bert")
})
