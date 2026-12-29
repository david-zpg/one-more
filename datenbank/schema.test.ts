import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto"
import { beforeEach, describe, expect, it } from "vitest"

const SQL = readFileSync("datenbank/schema.sql", "utf8").replaceAll("HIER_GRUPPENCODE", "TESTGRUPPE")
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
type Stand = { name: string; start: string | null; tage: Record<string, number>; versuche: { start: string; aus: number }[] }
type Zeile = { name: string; gruppe: string; serie: number; gesamt: number; heute: boolean; ich: boolean; aus: number | null }
const neuerCode = () => crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()
const dazu = async (name: string, code = neuerCode()) => {
  await app("beitreten", "testgruppe", name, code)
  return code
}
const abgleich = (code: string, tage: object = {}) => app<Stand>("abgleich", code, JSON.stringify(tage))

beforeEach(async () => {
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec("create role anon; create role authenticated;")
  await db.exec(SQL)
  await heute("2027-01-03")
}, 60_000)

describe("beitreten", () => {
  it("nimmt den Code vom Handy an, mit dem man seinen Stand bekommt", async () => {
    const code = await dazu("  Frau  Planke ")
    expect(await abgleich(code)).toEqual({ name: "Frau Planke", passwort: false, start: null, tage: {}, versuche: [], gutschriften: [] })
    expect((await abgleich(code.toLowerCase().replace(/(.{4})/g, "$1-"))).name).toBe("Frau Planke")
  })
  it("vergibt jeden Namen nur einmal, auch bei anderer Schreibweise", async () => {
    await dazu("Eisenbert")
    await expect(dazu("eisenBERT")).rejects.toThrow("name_vergeben")
  })
  it("lässt sich mit demselben Code wiederholen, falls die Antwort verloren ging", async () => {
    const c = await dazu("Bert")
    await dazu("Bert", c)
    await dazu("Berta", c)
    expect((await abgleich(c)).name).toBe("Berta")
    expect((await db.query("select 1 from privat.personen")).rows).toHaveLength(1)
    await dazu("Bert")
    await expect(dazu("Bert", c)).rejects.toThrow("name_vergeben")
  })
  it("lehnt zu kurze Codes ab", async () => {
    await expect(dazu("Bert", "1234")).rejects.toThrow("code_falsch")
  })
  it("bremst massenhafte Anmeldungen", async () => {
    await db.exec("insert into privat.personen (name, code_hash) select 'P' || i, 'h' || i from generate_series(1, 100) i")
    await expect(dazu("Bert")).rejects.toThrow("zu_viele")
  })
  it("lehnt falsche Gruppen und unpassende Namen ab", async () => {
    await expect(app("beitreten", "falsch", "Bert", neuerCode())).rejects.toThrow("gruppe_falsch")
    for (const n of ["", "a", "x".repeat(21), "a\nb", "<b>x</b>"])
      await expect(dazu(n)).rejects.toThrow("name_ungueltig")
  })
})

describe("abgleich", () => {
  it("behält je Tag den größeren Wert und setzt den Start", async () => {
    const c = await dazu("Bert")
    await abgleich(c, { "2027-01-02": 5, "2027-01-03": 1 })
    expect(await abgleich(c, { "2027-01-02": 2, "2027-01-03": 4 })).toEqual({
      name: "Bert", passwort: false, start: "2027-01-02", tage: { "2027-01-02": 5, "2027-01-03": 4 }, versuche: [], gutschriften: [],
    })
  })
  it("ignoriert unmögliche Angaben", async () => {
    const c = await dazu("Bert")
    await heute("2027-02-01")
    const s = await abgleich(c, {
      "2026-12-31": 5, "2027-02-02": 5, "2027-02-01": -3, "2027-01-31": 99999, "2027-01-30": "x", quatsch: 1,
    })
    expect(s).toMatchObject({ start: null, tage: {} })
  })
  it("nimmt auch Tage an, die lange zurückliegen", async () => {
    const c = await dazu("Bert")
    await heute("2027-03-01")
    expect(await abgleich(c, { "2027-01-01": 1, "2027-01-20": 5 })).toMatchObject({ start: "2027-01-01" })
  })
  it("verschiebt einen gesetzten Start nicht mehr nach vorn", async () => {
    const c = await dazu("Bert")
    await abgleich(c, { "2027-01-02": 1, "2027-01-03": 2 })
    expect(await abgleich(c, { "2027-01-01": 1 })).toEqual({
      name: "Bert", passwort: false, start: "2027-01-02", tage: { "2027-01-02": 1, "2027-01-03": 2 }, versuche: [], gutschriften: [],
    })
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
    expect(Object.fromEntries(r.map((z) => [z.name, [z.gruppe, z.serie, z.gesamt, z.heute, z.ich, z.aus]]))).toEqual({
      Anna: ["januar", 3, 6, true, true, null],
      Bert: ["januar", 1, 11, false, false, 2],
      Cleo: ["spaeter", 1, 1, false, false, null],
      Dora: ["spaeter", 0, 0, false, false, null],
    })
  })
  it("führt bis zum 1. Januar alle Angemeldeten in der ersten Liste", async () => {
    await heute("2026-12-30")
    const a = await dazu("Anna")
    expect((await app<Zeile[]>("rangliste", a))[0].gruppe).toBe("januar")
  })
  it("behält die Serie, wenn das Jahr geschafft ist", async () => {
    const a = await dazu("Anna")
    await db.exec(`update privat.personen set start = '2027-01-01';
      insert into privat.tage select id, date '2027-01-01' + i, i + 1 from privat.personen, generate_series(0, 364) i`)
    await heute("2028-01-05")
    expect((await app<Zeile[]>("rangliste", a))[0].serie).toBe(365)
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

it("die App kommt nur über die freigegebenen Funktionen an die Daten", async () => {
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
  // Auch mit dem Platzhalter aus dem Projekt bleibt der echte Gruppencode gültig.
  await db.exec(readFileSync("datenbank/schema.sql", "utf8"))
  await dazu("Cleo")
  await heute("2027-01-03")
  expect((await abgleich(c)).name).toBe("Bert")
})

describe("bestwerte", () => {
  type Best = { art: string; name: string; wert: number; ich: boolean }
  const best = (code: string, neu: object = {}) => app<Best[]>("bestwerte", code, JSON.stringify(neu))
  it("behält das bessere Ergebnis: mehr Liegestütze oder weniger Zeit", async () => {
    const c = await dazu("Bert")
    await best(c, { minute: 30, zeit50: 900 })
    const e = await best(c, { minute: 25, zeit50: 850 })
    expect(e).toContainEqual({ art: "minute", name: "Bert", wert: 30, ich: true })
    expect(e).toContainEqual({ art: "zeit50", name: "Bert", wert: 850, ich: true })
  })
  it("zeigt die Ergebnisse der anderen, aber nicht ihren besten Satz", async () => {
    const a = await dazu("Anna")
    const b = await dazu("Bert")
    await best(a, { minute: 40, satz: 22 })
    expect(await best(b)).toEqual([{ art: "minute", name: "Anna", wert: 40, ich: false }])
    expect(await best(a)).toHaveLength(2)
  })
  it("ignoriert unmögliche Angaben", async () => {
    const c = await dazu("Bert")
    expect(await best(c, { minute: 500, zeit50: 10, zeit100: -5, pausenlos: "viele", quatsch: 3, satz: 1.5 })).toEqual([])
    expect(await app("bestwerte", c, "[1,2]")).toEqual([])
    await expect(best("x")).rejects.toThrow("code_falsch")
  })
})

describe("anfeuern", () => {
  type Zurufe = { bekommen: { von: string; zuruf: number }[]; gesendet: Record<string, number> }
  const zurufe = (code: string) => app<Zurufe>("zurufe", code)
  it("kommt an, gilt einen Tag und lässt sich ändern", async () => {
    const a = await dazu("Anna")
    const b = await dazu("Bert")
    await app("anfeuern", a, "Bert", 1)
    await app("anfeuern", a, "bert", 2)
    expect(await zurufe(b)).toEqual({ bekommen: [{ von: "Anna", zuruf: 2 }], gesendet: {}, sorten: 8 })
    expect(await zurufe(a)).toEqual({ bekommen: [], gesendet: { Bert: 2 }, sorten: 8 })
    await heute("2027-01-04")
    expect(await zurufe(b)).toEqual({ bekommen: [], gesendet: {}, sorten: 8 })
    await app("anfeuern", b, "Anna", 3)
    expect((await db.query("select * from privat.zurufe")).rows).toHaveLength(1)
  })
  it("lehnt Unbekannte, sich selbst und andere Zurufe ab", async () => {
    const a = await dazu("Anna")
    await dazu("Bert")
    await expect(app("anfeuern", a, "Niemand", 1)).rejects.toThrow("name_unbekannt")
    await expect(app("anfeuern", a, "Anna", 1)).rejects.toThrow("name_unbekannt")
    await app("anfeuern", a, "Bert", 8)
    await expect(app("anfeuern", a, "Bert", 9)).rejects.toThrow("zuruf_ungueltig")
    await expect(app("anfeuern", "x", "Bert", 1)).rejects.toThrow("code_falsch")
  })
  it("verschwindet mit dem Konto", async () => {
    const a = await dazu("Anna")
    const b = await dazu("Bert")
    await app("anfeuern", a, "Bert", 1)
    await app("bestwerte", a, '{"minute":20}')
    await app("loeschen", a)
    expect((await zurufe(b)).bekommen).toEqual([])
    expect((await db.query("select * from privat.bestwerte")).rows).toEqual([])
  })
})

describe("neustart", () => {
  it("geht erst nach dem Ausscheiden", async () => {
    const c = await dazu("Bert")
    await abgleich(c, { "2027-01-01": 1, "2027-01-02": 2 })
    await expect(app("neustart", c)).rejects.toThrow("noch_dabei")
    const neu = await dazu("Cleo")
    await expect(app("neustart", neu)).rejects.toThrow("noch_dabei")
  })
  it("beginnt heute bei Tag 1, der alte Versuch bleibt in der Januar-Liste sichtbar", async () => {
    const c = await dazu("Bert")
    await abgleich(c, { "2027-01-01": 1, "2027-01-02": 2 })
    await heute("2027-01-05")
    await app("neustart", c)
    const s = await abgleich(c, { "2027-01-05": 1, "2027-01-03": 3 })
    expect(s).toMatchObject({ start: "2027-01-05", versuche: [{ start: "2027-01-01", aus: 3 }] })
    // Nachträglich lässt sich der alte Versuch nicht mehr retten.
    expect(s.tage).toEqual({ "2027-01-01": 1, "2027-01-02": 2, "2027-01-05": 1 })
    const r = await app<Zeile[]>("rangliste", c)
    expect(r.map((z) => [z.gruppe, z.serie, z.aus, z.heute, z.gesamt])).toEqual([
      ["januar", 2, 3, false, 4],
      ["spaeter", 1, null, true, 4],
    ])
  })
  it("zeigt bei mehreren späteren Versuchen nur den aktuellen", async () => {
    const c = await dazu("Bert")
    await abgleich(c, { "2027-01-02": 1 })
    await heute("2027-01-05")
    await app("neustart", c)
    await heute("2027-01-08")
    await app("neustart", c)
    expect(await app<Zeile[]>("rangliste", c)).toHaveLength(1)
    expect((await abgleich(c)).versuche).toEqual([{ start: "2027-01-02", aus: 2 }, { start: "2027-01-05", aus: 1 }])
  })
})

describe("saetze", () => {
  const satz = (anzahl: number, mehr: object = {}) =>
    ({ id: crypto.randomUUID(), datum: "2027-01-03", beginn: "2027-01-03T10:00:00Z", dauer: 30, anzahl, art: null, ...mehr })
  const sende = (code: string, ...s: object[]) => app("saetze", code, JSON.stringify(s))
  it("addiert Sätze von zwei Handys, ohne einen doppelt zu zählen", async () => {
    const c = await dazu("Bert")
    const a = satz(10), b = satz(7)
    await sende(c, a)
    await abgleich(c, { "2027-01-03": 10 })
    await sende(c, a, b)
    expect((await abgleich(c, { "2027-01-03": 10 })).tage).toEqual({ "2027-01-03": 17 })
  })
  it("lässt einen Satz wachsen, aber nie schrumpfen", async () => {
    const c = await dazu("Bert")
    const a = satz(4)
    await sende(c, a)
    await sende(c, { ...a, anzahl: 9, dauer: 50 })
    await sende(c, { ...a, anzahl: 2 })
    const r = await db.query("select anzahl, dauer from privat.saetze")
    expect(r.rows).toEqual([{ anzahl: 9, dauer: 50 }])
  })
  it("ignoriert Kaputtes und fremde Sätze", async () => {
    const c = await dazu("Bert")
    const d = await dazu("Dora")
    const a = satz(4)
    await sende(c, a)
    await sende(d, { ...a, anzahl: 50 }, satz(0), satz(6000), satz(3, { datum: "2026-12-31" }), satz(3, { datum: "2027-01-04" }), satz(3, { id: "x" }), { quatsch: 1 })
    expect((await db.query("select anzahl from privat.saetze")).rows).toEqual([{ anzahl: 4 }])
    expect((await abgleich(d)).tage).toEqual({})
    await expect(sende("x", a)).rejects.toThrow("code_falsch")
  })
  it("verschwindet mit dem Konto", async () => {
    const c = await dazu("Bert")
    await sende(c, satz(4))
    await app("loeschen", c)
    expect((await db.query("select 1 from privat.saetze")).rows).toEqual([])
  })
})

describe("wettbewerbe", () => {
  type Leute = { name: string; wert: number; heute: number; aus: number | null; wann: string | null; ich: boolean }
  type Wett = { id: string; name: string; art: string; dabei: boolean; meins: boolean; von: string | null; leute: Leute[] }
  const liste = (code: string) => app<Wett[]>("wettbewerbe", code)
  const neu = async (code: string, mehr: object = {}) => {
    const id = crypto.randomUUID()
    await app("erstellen", code, JSON.stringify({ id, name: "Test", art: "meiste", ziel: 1, plus: 0, start: "2027-01-03", tage: 7, max: null, ...mehr }))
    return id
  }
  const stand = async (code: string) => Object.fromEntries((await liste(code))[0].leute.map((l) => [l.name, l]))

  it("rechnet einen Satz automatisch in allen laufenden Challenges an, nur im Zeitraum", async () => {
    const a = await dazu("Anna")
    await abgleich(a, { "2027-01-01": 50, "2027-01-02": 50 })
    await neu(a)
    await neu(a, { name: "Zusammen", art: "gemeinsam", ziel: 1000, start: "2027-01-03" })
    await neu(a, { name: "Später", start: "2027-01-04" })
    await app("saetze", a, JSON.stringify([{ id: crypto.randomUUID(), datum: "2027-01-03", beginn: "2027-01-03T10:00:00Z", dauer: 60, anzahl: 47, art: null }]))
    expect((await liste(a)).map((w) => [w.name, w.leute[0].wert]).sort()).toEqual([["Später", 0], ["Test", 47], ["Zusammen", 47]])
    expect((await abgleich(a)).tage["2027-01-03"]).toBe(47)
  })
  it("sehen alle, mitmachen geht mit einem Tipp und wieder zurück vor dem Start", async () => {
    const a = await dazu("Anna")
    const b = await dazu("Bert")
    const id = await neu(a, { start: "2027-01-05" })
    expect((await liste(b))[0]).toMatchObject({ dabei: false, meins: false, von: "Anna" })
    await app("mitmachen", b, id, true)
    await app("mitmachen", b, id, true)
    expect((await liste(b))[0].leute).toHaveLength(2)
    await app("mitmachen", b, id, false)
    expect((await liste(b))[0].dabei).toBe(false)
    await app("mitmachen", b, id, true)
    await heute("2027-01-05")
    await expect(app("mitmachen", b, id, false)).rejects.toThrow("schon_begonnen")
  })
  it("lässt bei täglichen Challenges nur bis zum Ende des ersten Tages einsteigen", async () => {
    const a = await dazu("Anna")
    const b = await dazu("Bert")
    const t = await neu(a, { art: "taeglich", ziel: 5 })
    const m = await neu(a)
    await heute("2027-01-04")
    await expect(app("mitmachen", b, t, true)).rejects.toThrow("zu_spaet")
    await app("mitmachen", b, m, true)
    await heute("2027-01-10")
    await expect(app("mitmachen", await dazu("Cleo"), m, true)).rejects.toThrow("zu_spaet")
  })
  it("ein Duell ist nach zwei Personen voll", async () => {
    const a = await dazu("Anna")
    const id = await neu(a, { max: 2 })
    await app("mitmachen", await dazu("Bert"), id, true)
    await expect(app("mitmachen", await dazu("Cleo"), id, true)).rejects.toThrow("challenge_voll")
  })
  it("taeglich: mit Steigerung, wer einen Tag verpasst, ist raus", async () => {
    const a = await dazu("Anna")
    const b = await dazu("Bert")
    const id = await neu(a, { art: "taeglich", ziel: 10, plus: 5 })
    await app("mitmachen", b, id, true)
    await heute("2027-01-05")
    await abgleich(a, { "2027-01-03": 10, "2027-01-04": 15, "2027-01-05": 12 })
    await abgleich(b, { "2027-01-03": 10, "2027-01-04": 14, "2027-01-05": 99 })
    expect(await stand(a)).toMatchObject({ Anna: { wert: 2, heute: 12, aus: null }, Bert: { wert: 1, aus: 2 } })
    await heute("2027-02-01")
    expect(await stand(a)).toMatchObject({ Anna: { wert: 2, aus: 3 } })
  })
  it("zuerst: merkt sich, wann das Ziel erreicht war", async () => {
    const a = await dazu("Anna")
    await neu(a, { art: "zuerst", ziel: 20 })
    const s = (beginn: string, anzahl: number) => ({ id: crypto.randomUUID(), datum: "2027-01-03", beginn, dauer: 60, anzahl, art: null })
    await app("saetze", a, JSON.stringify([s("2027-01-03T08:00:00Z", 12)]))
    expect((await stand(a)).Anna.wann).toBeNull()
    await app("saetze", a, JSON.stringify([s("2027-01-03T09:00:00Z", 8), s("2027-01-03T10:00:00Z", 8)]))
    expect(Date.parse((await stand(a)).Anna.wann!)).toBe(Date.parse("2027-01-03T09:01:00Z"))
  })
  it("lehnt unpassende Angaben ab", async () => {
    const a = await dazu("Anna")
    for (const f of [{ name: "x" }, { name: "<b>hallo</b>" }, { art: "quatsch" }, { ziel: 0 }, { ziel: "viele" }, { art: "taeglich", ziel: 5000 }, { plus: -1 },
      { start: "2027-01-02" }, { start: "morgen" }, { tage: 0 }, { tage: 400 }, { max: 1 }, { id: "x" }])
      await expect(neu(a, f), JSON.stringify(f)).rejects.toThrow("angaben_falsch")
    await expect(neu("x")).rejects.toThrow("code_falsch")
    await heute("2026-12-28")
    await expect(neu(a, { start: "2026-12-30" })).rejects.toThrow("angaben_falsch")
  })
  it("begrenzt eigene offene Challenges und lässt sich ohne Doppel wiederholen", async () => {
    const a = await dazu("Anna")
    const id = crypto.randomUUID()
    await neu(a, { id })
    await neu(a, { id })
    expect(await liste(a)).toHaveLength(1)
    for (let i = 0; i < 9; i++) await neu(a)
    await expect(neu(a)).rejects.toThrow("zu_viele_challenges")
  })
  it("löschen darf nur, wer sie erstellt hat, und nur vor dem Start oder allein", async () => {
    const a = await dazu("Anna")
    const b = await dazu("Bert")
    const id = await neu(a)
    await expect(app("entfernen", b, id)).rejects.toThrow("nicht_erlaubt")
    await app("mitmachen", b, id, true)
    await expect(app("entfernen", a, id)).rejects.toThrow("schon_begonnen")
    const spaeter = await neu(a, { start: "2027-01-05" })
    await app("mitmachen", b, spaeter, true)
    await app("entfernen", a, spaeter)
    const allein = await neu(a)
    await app("entfernen", a, allein)
    expect((await liste(a)).map((w) => w.id)).toEqual([id])
  })
  it("bleibt bestehen, wenn die Person ihr Konto löscht, und verschwindet 30 Tage nach dem Ende", async () => {
    const a = await dazu("Anna")
    const b = await dazu("Bert")
    await app("mitmachen", b, await neu(a), true)
    await app("loeschen", a)
    expect((await liste(b))[0]).toMatchObject({ von: null, leute: [{ name: "Bert" }] })
    await heute("2027-02-08")
    expect(await liste(b)).toHaveLength(1)
    await heute("2027-02-09")
    expect(await liste(b)).toHaveLength(0)
  })
})

it("rangliste zählt heute, diese Woche ab Montag, diesen Monat und den besten Satz", async () => {
  const c = await dazu("Bert")
  // Der 3. Februar 2027 ist ein Mittwoch, der 1. ein Montag.
  await heute("2027-02-03")
  await abgleich(c, { "2027-01-30": 100, "2027-01-31": 50, "2027-02-01": 7, "2027-02-03": 5 })
  await app("saetze", c, JSON.stringify([{ id: crypto.randomUUID(), datum: "2027-02-03", beginn: "2027-02-03T10:00:00Z", dauer: 9, anzahl: 6, art: null }]))
  await app("bestwerte", c, '{"satz":4}')
  expect((await app<object[]>("rangliste", c))[0]).toMatchObject({ tag: 6, woche: 13, monat: 13, gesamt: 163, satz: 6 })
  await heute("2027-02-04")
  expect((await app<object[]>("rangliste", c))[0]).toMatchObject({ tag: 0, woche: 13 })
  const d = await dazu("Dora")
  expect((await app<{ name: string }[]>("rangliste", d)).find((x) => x.name === "Dora")).toMatchObject({ tag: 0, woche: 0, monat: 0, satz: 0 })
})

it("training liefert nur die eigenen Sätze, je Tag zusammengezählt", async () => {
  const c = await dazu("Bert")
  const d = await dazu("Dora")
  await heute("2027-02-03")
  await abgleich(c)
  const satz = (datum: string, dauer: number) => ({ id: crypto.randomUUID(), datum, beginn: `${datum}T10:00:00Z`, dauer, anzahl: 6, art: null })
  await app("saetze", c, JSON.stringify([satz("2027-02-02", 9), satz("2027-02-02", 11), satz("2027-02-03", 5)]))
  expect(await app("training", c)).toEqual({ "2027-02-02": { saetze: 2, dauer: 20 }, "2027-02-03": { saetze: 1, dauer: 5 } })
  expect(await app("training", d)).toEqual({})
  await expect(app("training", "FALSCH")).rejects.toThrow("code_falsch")
})
