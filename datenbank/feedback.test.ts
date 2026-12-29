import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto"
import { beforeEach, describe, expect, it } from "vitest"

const SQL = readFileSync("datenbank/schema.sql", "utf8").replaceAll("HIER_GRUPPENCODE", "TESTGRUPPE")
const FUER_ANNA = SQL.replaceAll("HIER_POSTFACH_NAME", "anna")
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
type Post = { id: string; von: string; art: string; inhalt: string; geraet: string; version: string; am: string; gelesen: boolean; antwort: string | null; erledigt: boolean }
type Eigene = { id: string; art: string; inhalt: string; am: string; antwort: string | null; neu: boolean; erledigt: boolean }
type Stand = { postfach: Post[] | null; meine: Eigene[] }
const dazu = async (name: string) => {
  const code = crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()
  await app("beitreten", "TESTGRUPPE", name, code)
  return code
}
const stand = (code: string) => app<Stand>("feedback", code)
const sende = async (code: string, mehr: object = {}) => {
  const id = crypto.randomUUID()
  await app("feedback_senden", code, JSON.stringify({ id, art: "problem", inhalt: "Zählt nicht", geraet: "iPhone", version: "v1", ...mehr }))
  return id
}

let a: string, b: string, c: string
beforeEach(async () => {
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec("create role anon; create role authenticated;")
  await db.exec(SQL)
  a = await dazu("Anna"); b = await dazu("Bert"); c = await dazu("Cleo")
  await db.exec(FUER_ANNA)
}, 60_000)

describe("Feedback", () => {
  it("landet nur im Postfach der zuständigen Person", async () => {
    await sende(b, { inhalt: "  Bei mir zählt es doppelt  " })
    const s = await stand(a)
    expect(s.postfach).toHaveLength(1)
    expect(s.postfach![0]).toMatchObject({ von: "Bert", art: "problem", inhalt: "Bei mir zählt es doppelt", geraet: "iPhone", version: "v1", gelesen: false, antwort: null, erledigt: false })
    expect(s.meine).toEqual([])
    expect((await stand(b)).postfach).toBeNull()
    expect((await stand(b)).meine).toMatchObject([{ inhalt: "Bei mir zählt es doppelt", antwort: null, neu: false }])
    expect(await stand(c)).toEqual({ postfach: null, meine: [] })
  })
  it("kommt beim zweiten Versuch mit derselben Kennung nicht doppelt an", async () => {
    const id = await sende(b)
    await sende(b, { id })
    expect((await stand(a)).postfach).toHaveLength(1)
    await expect(sende(c, { id })).rejects.toThrow("angaben_falsch")
  })
  it("braucht eine bekannte Art und einen Text, der nicht zu lang ist", async () => {
    await expect(sende(b, { art: "spam" })).rejects.toThrow("feedback_ungueltig")
    await expect(sende(b, { inhalt: "   " })).rejects.toThrow("feedback_ungueltig")
    await expect(sende(b, { inhalt: null })).rejects.toThrow("feedback_ungueltig")
    await expect(sende(b, { inhalt: "x".repeat(1001) })).rejects.toThrow("feedback_ungueltig")
    await sende(b, { inhalt: "x".repeat(1000), geraet: "y".repeat(900), version: null })
    expect((await stand(a)).postfach![0].geraet).toHaveLength(300)
  })
  it("ist auf 20 je Person und Tag begrenzt", async () => {
    for (let i = 0; i < 20; i++) await sende(b)
    await expect(sende(b)).rejects.toThrow("zu_viel_feedback")
    await sende(c)
    await db.exec("update privat.feedback set am = am - interval '25 hours'")
    await sende(b)
  })
  it("lässt nur die zuständige Person antworten und abhaken", async () => {
    const id = await sende(b)
    for (const was of ["antwort", "erledigt", "offen"])
      await expect(app("feedback_bearbeiten", b, id, was, "Hallo")).rejects.toThrow("nicht_erlaubt")
    await app("feedback_bearbeiten", a, id, "antwort", " Ist behoben. ")
    await app("feedback_bearbeiten", a, id, "erledigt", "")
    expect((await stand(a)).postfach![0]).toMatchObject({ antwort: "Ist behoben.", erledigt: true, gelesen: true })
    expect((await stand(b)).meine[0]).toMatchObject({ antwort: "Ist behoben.", neu: true, erledigt: true })
    expect((await stand(c)).meine).toEqual([])
    await app("feedback_bearbeiten", a, id, "offen", "")
    expect((await stand(a)).postfach![0].erledigt).toBe(false)
    await expect(app("feedback_bearbeiten", a, id, "antwort", " ")).rejects.toThrow("feedback_ungueltig")
    await expect(app("feedback_bearbeiten", a, id, "weg", "")).rejects.toThrow("angaben_falsch")
  })
  it("merkt sich Gelesenes getrennt für beide Seiten", async () => {
    const id = await sende(b), zweite = await sende(b)
    await app("feedback_gelesen", b, JSON.stringify([id]))
    expect((await stand(a)).postfach!.every((p) => !p.gelesen)).toBe(true)
    await app("feedback_gelesen", a, JSON.stringify([id]))
    expect((await stand(a)).postfach!.find((p) => p.id === id)!.gelesen).toBe(true)
    expect((await stand(a)).postfach!.find((p) => p.id === zweite)!.gelesen).toBe(false)
    await app("feedback_bearbeiten", a, id, "antwort", "Danke!")
    await app("feedback_gelesen", a, JSON.stringify([id]))
    await app("feedback_gelesen", c, JSON.stringify([id]))
    expect((await stand(b)).meine.find((p) => p.id === id)!.neu).toBe(true)
    await app("feedback_gelesen", b, JSON.stringify([id, "quatsch"]))
    expect((await stand(b)).meine.find((p) => p.id === id)!.neu).toBe(false)
  })
  it("verschwindet mit dem Konto", async () => {
    await sende(b)
    await app("loeschen", b)
    expect((await stand(a)).postfach).toEqual([])
  })
  it("verlangt einen gültigen Code und versteckt die Tabellen", async () => {
    await expect(stand("FALSCH")).rejects.toThrow("code_falsch")
    await expect(sende("FALSCH")).rejects.toThrow("code_falsch")
    await db.exec("set role anon")
    await expect(db.query("select * from privat.feedback")).rejects.toThrow("permission denied")
    await db.exec("reset role")
  })
})

describe("Postfach", () => {
  it("bleibt beim erneuten Einspielen mit Platzhalter bei derselben Person", async () => {
    await db.exec(SQL)
    expect((await stand(a)).postfach).toEqual([])
    expect((await stand(b)).postfach).toBeNull()
  })
  it("bricht ab, wenn es den Spitznamen nicht gibt", async () => {
    await expect(db.exec(SQL.replaceAll("HIER_POSTFACH_NAME", "Niemand"))).rejects.toThrow("Spitzname für das Postfach nicht gefunden")
  })
})
