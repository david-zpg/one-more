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
type G = {
  id: string; name: string; einladung: string; leitung: boolean
  leute: { name: string; ich: boolean; leitung: boolean }[]
  rekorde: { satz: { name: string; wert: number } | null; tag: { name: string; wert: number; datum: string } | null; gemeinsam: { wert: number; datum: string } | null }
}
const neuerCode = () => crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()
const dazu = async (name: string, gruppe = "TESTGRUPPE") => {
  const code = neuerCode()
  await app("beitreten", gruppe, name, code)
  return code
}
const gruppen = (code: string) => app<G[]>("gruppen", code)
const erstelle = async (code: string, name = "Kollegen") => {
  const id = crypto.randomUUID()
  await app("gruppe_erstellen", code, id, name)
  return (await gruppen(code)).find((g) => g.id === id)!
}
const namen = (g?: G) => g?.leute.map((p) => p.name)

let a: string, b: string, c: string
beforeEach(async () => {
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec("create role anon; create role authenticated;")
  await db.exec(SQL)
  await db.exec("create or replace function privat.heute() returns date language sql as $$ select date '2027-01-03' $$")
  a = await dazu("Anna"); b = await dazu("Bert"); c = await dazu("Cleo")
}, 60_000)

describe("Gruppen", () => {
  it("gehören erst einmal nur dem, der sie erstellt", async () => {
    const g = await erstelle(a, "  Die   Kollegen ")
    expect(g).toMatchObject({ name: "Die Kollegen", leitung: true, leute: [{ name: "Anna", ich: true, leitung: true }] })
    expect(g.einladung).toMatch(/^([0-9A-F]{4}-){3}[0-9A-F]{4}$/)
    expect(await gruppen(b)).toEqual([])
  })
  it("entstehen beim zweiten Versuch mit derselben Kennung nicht doppelt", async () => {
    const id = crypto.randomUUID()
    await app("gruppe_erstellen", a, id, "Team")
    await app("gruppe_erstellen", a, id, "Team")
    expect(await gruppen(a)).toHaveLength(1)
    await expect(app("gruppe_erstellen", b, id, "Team")).rejects.toThrow("angaben_falsch")
  })
  it("brauchen einen ordentlichen Namen und sind je Person begrenzt", async () => {
    await expect(app("gruppe_erstellen", a, crypto.randomUUID(), "x")).rejects.toThrow("angaben_falsch")
    await expect(app("gruppe_erstellen", a, crypto.randomUUID(), "<b>Team")).rejects.toThrow("angaben_falsch")
    for (let i = 0; i < 10; i++) await erstelle(a, `Team ${i}`)
    await expect(app("gruppe_erstellen", a, crypto.randomUUID(), "Team")).rejects.toThrow("zu_viele_gruppen")
  })
  it("lassen sich mit der Einladung ansehen und betreten, in jeder Schreibweise", async () => {
    const g = await erstelle(a)
    const klein = g.einladung.toLowerCase().replaceAll("-", " ")
    expect(await app("einladung", b, klein)).toEqual({ name: "Kollegen", leute: 1, dabei: false })
    await app("gruppe_beitreten", b, klein)
    await app("gruppe_beitreten", b, klein)
    expect(await app("einladung", b, klein)).toEqual({ name: "Kollegen", leute: 2, dabei: true })
    const [bei] = await gruppen(b)
    expect(bei.leitung).toBe(false)
    expect(namen(bei)).toEqual(["Anna", "Bert"])
  })
  it("lehnen falsche Einladungen ab", async () => {
    expect(await app("einladung", b, "TESTGRUPPE")).toBeNull()
    await expect(app("gruppe_beitreten", b, "0000-0000-0000-0000")).rejects.toThrow("einladung_falsch")
    await expect(app("gruppe_beitreten", b, "")).rejects.toThrow("einladung_falsch")
  })
  it("nehmen Neue schon beim Anmelden auf", async () => {
    const g = await erstelle(a)
    const d = await dazu("Dora", g.einladung.toLowerCase())
    expect(namen((await gruppen(d))[0])).toEqual(["Anna", "Dora"])
    expect(await app<unknown[]>("rangliste", d)).toHaveLength(4)
  })
  it("verlieren beim Anmelden nichts, wenn die Antwort verloren geht", async () => {
    const g = await erstelle(a)
    const code = neuerCode()
    await app("beitreten", g.einladung, "Dora", code)
    await app("beitreten", g.einladung, "Dora", code)
    expect(await gruppen(code)).toHaveLength(1)
  })
})

describe("Verwaltung", () => {
  const zuDritt = async () => {
    const g = await erstelle(a)
    await app("gruppe_beitreten", b, g.einladung)
    await app("gruppe_beitreten", c, g.einladung)
    return g
  }
  it("ist nur für die Leitung", async () => {
    const g = await zuDritt()
    for (const [was, wert] of [["name", "Neu hier"], ["einladung", ""], ["raus", "Cleo"], ["leitung", "Bert"], ["loeschen", ""]])
      await expect(app("gruppe_verwalten", b, g.id, was, wert)).rejects.toThrow("nicht_erlaubt")
    await expect(app("gruppe_verwalten", await dazu("Dora"), g.id, "loeschen", "")).rejects.toThrow("nicht_erlaubt")
  })
  it("ändert den Namen und erneuert die Einladung", async () => {
    const g = await zuDritt()
    await app("gruppe_verwalten", a, g.id, "name", "Neu hier")
    await app("gruppe_verwalten", a, g.id, "einladung", "")
    const [neu] = await gruppen(b)
    expect(neu.name).toBe("Neu hier")
    expect(neu.einladung).not.toBe(g.einladung)
    await expect(app("gruppe_beitreten", await dazu("Dora"), g.einladung)).rejects.toThrow("einladung_falsch")
  })
  it("entfernt jemanden, und der alte Link gilt dann nicht mehr", async () => {
    const g = await zuDritt()
    await app("gruppe_verwalten", a, g.id, "raus", "bert")
    expect(await gruppen(b)).toEqual([])
    expect(namen((await gruppen(a))[0])).toEqual(["Anna", "Cleo"])
    await expect(app("gruppe_beitreten", b, g.einladung)).rejects.toThrow("einladung_falsch")
    await expect(app("gruppe_verwalten", a, g.id, "raus", "Anna")).rejects.toThrow("nicht_erlaubt")
  })
  it("lässt sich teilen", async () => {
    const g = await zuDritt()
    await app("gruppe_verwalten", a, g.id, "leitung", "Cleo")
    expect((await gruppen(c))[0].leitung).toBe(true)
    expect((await gruppen(a))[0].leitung).toBe(true)
  })
  it("geht beim Verlassen an das älteste Mitglied über", async () => {
    const g = await zuDritt()
    await app("gruppe_verlassen", a, g.id)
    expect(await gruppen(a)).toEqual([])
    expect((await gruppen(c))[0].leute).toEqual([
      { name: "Bert", ich: false, leitung: true }, { name: "Cleo", ich: true, leitung: false },
    ])
  })
  it("geht auch über, wenn die Leitung ihr Konto löscht", async () => {
    await zuDritt()
    await app("loeschen", a)
    expect((await gruppen(b))[0].leitung).toBe(true)
  })
  it("räumt leere und gelöschte Gruppen weg, die Konten bleiben", async () => {
    const g = await erstelle(a, "Allein")
    await app("gruppe_verlassen", a, g.id)
    const h = await zuDritt()
    await app("gruppe_verwalten", a, h.id, "loeschen", "")
    expect((await db.query("select * from privat.gruppen")).rows).toEqual([])
    expect(await gruppen(b)).toEqual([])
    expect(await app<unknown[]>("rangliste", b)).toHaveLength(3)
  })
})

describe("Gruppenrekorde", () => {
  it("nennen nur, was Mitglieder geschafft haben", async () => {
    const g = await erstelle(a)
    expect(g.rekorde).toEqual({ satz: null, tag: null, gemeinsam: null })
    await app("gruppe_beitreten", b, g.einladung)
    await app("abgleich", a, JSON.stringify({ "2027-01-01": 30, "2027-01-02": 10 }))
    await app("abgleich", b, JSON.stringify({ "2027-01-01": 5, "2027-01-02": 28 }))
    await app("abgleich", c, JSON.stringify({ "2027-01-01": 500 }))
    await app("bestwerte", b, JSON.stringify({ satz: 22 }))
    await app("bestwerte", c, JSON.stringify({ satz: 99 }))
    expect((await gruppen(a))[0].rekorde).toEqual({
      satz: { name: "Bert", wert: 22 },
      tag: { name: "Anna", wert: 30, datum: "2027-01-01" },
      gemeinsam: { wert: 38, datum: "2027-01-02" },
    })
  })
})

describe("Schutz", () => {
  it("lässt die App nicht direkt an die Tabellen", async () => {
    await db.exec("set role anon")
    for (const t of ["gruppen", "mitglieder"]) await expect(db.query(`select * from privat.${t}`)).rejects.toThrow()
    await db.exec("reset role")
  })
})
