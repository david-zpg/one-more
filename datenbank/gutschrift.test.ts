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
type Person = { name: string; gut: { datum: string; tag: number }[]; offen: { datum: string; tag: number; anzahl: number; art: string }[] }
type Zeile = { name: string; gruppe: string; serie: number; gesamt: number; aus: number | null; gut: number[] }
const heute = (d: string) => db.exec(`create or replace function privat.heute() returns date language sql as $$ select date '${d}' $$`)
const dazu = async (name: string) => {
  const code = crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()
  await app("beitreten", "TESTGRUPPE", name, code)
  return code
}
const tage = (code: string, neu: Record<string, number>) => app("abgleich", code, JSON.stringify(neu))
const stand = (code: string) => app<{ start: string | null; tage: Record<string, number>; versuche: unknown[]; gutschriften: string[] }>("abgleich", code, "{}")
const liste = async (name: string) => (await app<Person[]>("gutschriften", a)).find((p) => p.name === name)
const rang = async (name: string) => (await app<Zeile[]>("rangliste", a)).filter((z) => z.name === name)
const gut = (name: string, datum: string, ja = true) => app("tag_gutschreiben", a, name, datum, ja)

let a: string, b: string
beforeEach(async () => {
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec("create role anon; create role authenticated;")
  await db.exec(SQL)
  await heute("2027-01-05")
  a = await dazu("Anna"); b = await dazu("Bert")
  await db.exec(SQL.replaceAll("HIER_POSTFACH_NAME", "Anna"))
  await heute("2027-01-05")
}, 60_000)

describe("Tag gutschreiben", () => {
  it("bringt jemanden zurück, ohne Liegestütze dazuzuerfinden", async () => {
    await tage(b, { "2027-01-01": 1, "2027-01-02": 2, "2027-01-03": 1, "2027-01-04": 4 })
    expect(await rang("Bert")).toMatchObject([{ aus: 3, serie: 2, gut: [] }])
    expect((await liste("Bert"))!.offen).toEqual([{ datum: "2027-01-03", tag: 3, anzahl: 1, art: "luecke" }])
    await gut("Bert", "2027-01-03")
    expect(await rang("Bert")).toMatchObject([{ aus: null, serie: 4, gesamt: 8, gut: [3] }])
    expect(await stand(b)).toMatchObject({ start: "2027-01-01", gutschriften: ["2027-01-03"], tage: { "2027-01-03": 1 } })
    expect(await liste("Bert")).toMatchObject({ gut: [{ datum: "2027-01-03", tag: 3 }], offen: [] })
  })
  it("rettet auch den ersten Tag am 1. Januar", async () => {
    await tage(b, { "2027-01-02": 2, "2027-01-03": 3, "2027-01-04": 4 })
    expect(await rang("Bert")).toMatchObject([{ gruppe: "spaeter" }])
    expect((await liste("Bert"))!.offen).toMatchObject([{ datum: "2027-01-01", tag: 1, art: "start" }])
    await gut("Bert", "2027-01-01")
    expect(await rang("Bert")).toMatchObject([{ gruppe: "januar", aus: null, serie: 4, gut: [1] }])
    expect(await stand(b)).toMatchObject({ start: "2027-01-01" })
    // Zurückgenommen gilt wieder der eigene Anfang.
    await gut("Bert", "2027-01-01", false)
    expect(await stand(b)).toMatchObject({ start: "2027-01-02", gutschriften: [] })
  })
  it("hilft auch ohne einen einzigen gezählten Tag", async () => {
    await heute("2027-01-02")
    await gut("Bert", "2027-01-01")
    expect(await stand(b)).toMatchObject({ start: "2027-01-01", tage: {} })
    expect(await rang("Bert")).toMatchObject([{ aus: null, serie: 1 }])
    await gut("Bert", "2027-01-01", false)
    expect(await stand(b)).toMatchObject({ start: null })
  })
  it("macht einen Neustart rückgängig", async () => {
    await tage(b, { "2027-01-01": 1, "2027-01-02": 2, "2027-01-03": 3 })
    await app("neustart", b)
    await tage(b, { "2027-01-05": 5 })
    expect((await liste("Bert"))!.offen).toEqual([{ datum: "2027-01-04", tag: 4, anzahl: 0, art: "zurueck" }])
    await gut("Bert", "2027-01-04")
    expect(await stand(b)).toMatchObject({ start: "2027-01-01", versuche: [], gutschriften: ["2027-01-04"] })
    expect(await rang("Bert")).toMatchObject([{ gruppe: "januar", aus: null, serie: 5 }])
  })
  it("nimmt eine Gutschrift wieder zurück", async () => {
    await tage(b, { "2027-01-01": 1, "2027-01-02": 2, "2027-01-04": 4 })
    await gut("Bert", "2027-01-03")
    await gut("Bert", "2027-01-03", false)
    await gut("Bert", "2027-01-03", false)
    expect(await rang("Bert")).toMatchObject([{ aus: 3, gut: [] }])
    expect(await stand(b)).toMatchObject({ start: "2027-01-01" })
  })
  it("geht nicht für heute, geschaffte oder fremde Tage", async () => {
    await tage(b, { "2027-01-01": 1, "2027-01-02": 2, "2027-01-03": 3, "2027-01-04": 4 })
    for (const d of ["2027-01-05", "2027-01-02", "2026-12-31", "2027-02-01"])
      await expect(gut("Bert", d)).rejects.toThrow("tag_ungueltig")
    await expect(gut("Niemand", "2027-01-04")).rejects.toThrow("name_unbekannt")
  })
  it("darf nur, wem das Postfach gehört, auch nicht für sich selbst", async () => {
    await tage(b, { "2027-01-01": 1, "2027-01-02": 2, "2027-01-03": 3 })
    await expect(app("tag_gutschreiben", b, "Bert", "2027-01-04", true)).rejects.toThrow("nicht_erlaubt")
    await expect(app("gutschriften", b)).rejects.toThrow("nicht_erlaubt")
    await expect(app("gutschriften", "FALSCH")).rejects.toThrow("code_falsch")
    expect(await rang("Bert")).toMatchObject([{ aus: 4 }])
  })
  it("bietet vor dem Start nichts an und nennt höchstens fünf Lücken", async () => {
    await heute("2026-12-30")
    expect(await app("gutschriften", a)).toEqual([])
    await heute("2027-01-20")
    await tage(b, { "2027-01-01": 1 })
    expect((await liste("Bert"))!.offen.map((o) => o.tag)).toEqual([2, 3, 4, 5, 6])
  })
})
