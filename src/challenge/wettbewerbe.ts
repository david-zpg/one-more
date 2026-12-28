import { ERSTER_TAG, tagesListe } from "./tage"
import type { Datum } from "./tage"

/** taeglich deckt auch Serie, Steigerung und Knockout ab: Wer einen Tag verpasst, ist raus. */
export type WettArt = "meiste" | "zuerst" | "taeglich" | "gemeinsam"
export type Regeln = { art: WettArt; ziel: number; plus: number; start: Datum; ende: Datum }
export type Person = {
  name: string
  ich: boolean
  /** Liegestütze im Zeitraum, bei „taeglich“ geschaffte Tage. */
  wert: number
  heute: number
  aus: number | null
  /** Bei „zuerst“: Zeitpunkt, an dem das Ziel erreicht war. */
  wann: string | null
}
export type Wettbewerb = Regeln & {
  id: string
  name: string
  max: number | null
  von: string | null
  meins: boolean
  dabei: boolean
  leute: Person[]
}
export type Angaben = { name: string; art: WettArt; ziel: number; plus: number; start: Datum; tage: number; max: number | null }

export const ARTEN: [WettArt, string][] = [
  ["meiste", "Die meisten gewinnen"],
  ["zuerst", "Zuerst am Ziel"],
  ["taeglich", "Jeden Tag durchhalten"],
  ["gemeinsam", "Gemeinsames Ziel"],
]

const zahl = (n: number) => n.toLocaleString("de-DE")
const nr = (d: Datum) => Date.parse(`${d}T00:00:00Z`) / 864e5
const tage = (n: number) => `${n} ${n === 1 ? "Tag" : "Tage"}`
const nochTage = (n: number) => `${n} ${n === 1 ? "Tag" : "Tagen"}`

export function regelText({ art, ziel, plus, start, ende }: Regeln) {
  const n = nr(ende) - nr(start) + 1
  const zeitraum = n === 1 ? "an einem Tag" : `in ${n} Tagen`
  if (art === "meiste") return `Wer ${zeitraum} die meisten Liegestütze schafft, gewinnt.`
  if (art === "zuerst") return `Wer zuerst ${zahl(ziel)} Liegestütze schafft, gewinnt. Zeit: ${tage(n)}.`
  if (art === "gemeinsam") return `Alle zusammen ${zahl(ziel)} Liegestütze ${zeitraum}.`
  return `${tage(n)} lang jeden Tag ${
    plus ? `Liegestütze: am ersten Tag ${ziel}, dann täglich ${plus} mehr` : `${ziel} Liegestütze`
  }. Wer einen Tag verpasst, ist raus.`
}

export const zustand = (w: Regeln, heute: Datum) => (heute < w.start ? "kommt" : heute > w.ende ? "vorbei" : "laeuft")

export function statusText(w: Regeln, heute: Datum) {
  const z = zustand(w, heute)
  if (z === "vorbei") return "Beendet"
  if (z === "kommt") {
    const n = nr(w.start) - nr(heute)
    return n === 1 ? "Startet morgen" : `Startet in ${nochTage(n)}`
  }
  const n = nr(w.ende) - nr(heute) + 1
  return n === 1 ? "Endet heute um Mitternacht" : `Noch ${tage(n)}`
}

export function ordne(w: Wettbewerb) {
  /** Größer ist besser, gleich teilt sich den Platz. */
  const rang = (p: Person) =>
    w.art === "taeglich" ? (p.aus ? p.aus - 10_000 : 0) : w.art === "zuerst" && p.wann ? 1e15 - Date.parse(p.wann) : p.wert
  const liste = [...w.leute].sort((a, b) => rang(b) - rang(a) || b.wert - a.wert || a.name.localeCompare(b.name, "de"))
  return liste.map((p) => ({ ...p, platz: liste.findIndex((x) => rang(x) === rang(p)) + 1 }))
}

const summe = (w: Wettbewerb) => w.leute.reduce((s, p) => s + p.wert, 0)

/** Der eigene Stand; null, wenn man nicht mitmacht. */
export function fortschritt(w: Wettbewerb, heute: Datum): { ist: number; ziel: number; text: string } | null {
  const ich = w.leute.find((p) => p.ich)
  if (!ich) return null
  if (w.art === "gemeinsam") return { ist: summe(w), ziel: w.ziel, text: `Zusammen ${zahl(summe(w))} von ${zahl(w.ziel)}` }
  if (w.art === "zuerst") return { ist: ich.wert, ziel: w.ziel, text: `${zahl(ich.wert)} von ${zahl(w.ziel)}` }
  if (w.art === "meiste") {
    const liste = ordne(w)
    const platz = liste.find((p) => p.ich)!.platz
    return { ist: ich.wert, ziel: Math.max(1, liste[0].wert), text: `${zahl(ich.wert)}, das ist Platz ${platz}` }
  }
  if (ich.aus) return { ist: 0, ziel: 1, text: `Ausgeschieden an Tag ${ich.aus}` }
  const ziel = w.ziel + Math.max(0, nr(heute) - nr(w.start)) * w.plus
  return { ist: ich.heute, ziel, text: `Heute ${ich.heute} von ${ziel}` }
}

const aufzaehlung = (namen: string[]) =>
  namen.length > 1 ? `${namen.slice(0, -1).join(", ")} und ${namen.at(-1)}` : namen[0]

/** Ergebnis nach dem Ende. */
export function ausgang(w: Wettbewerb) {
  if (w.art === "gemeinsam")
    return summe(w) >= w.ziel ? "Gemeinsam geschafft!" : `Diesmal nicht geschafft: ${zahl(summe(w))} von ${zahl(w.ziel)}`
  const sieger = ordne(w)
    .filter((p) => p.platz === 1 && (w.art === "taeglich" ? !p.aus : w.art === "zuerst" ? p.wann : p.wert > 0))
    .map((p) => p.name)
  if (!sieger.length) return "Niemand hat gewonnen."
  return `${w.art === "taeglich" ? "Durchgehalten" : "Gewonnen"}: ${aufzaehlung(sieger)}`
}

export const plusTage = (d: Datum, n: number): Datum => new Date((nr(d) + n) * 864e5).toISOString().slice(0, 10)

/** Samstag des laufenden oder nächsten Wochenendes, sonntags erst der folgende. */
export const wochenende = (d: Datum) => tagesListe(d, 7).find((x) => new Date(`${x}T00:00:00Z`).getUTCDay() === 6)!

export const fruehestens = (heute: Datum) => (heute < ERSTER_TAG ? ERSTER_TAG : heute)

const vorlage = (name: string, art: WettArt, ziel: number, dauer: number, mehr: Partial<Angaben> = {}) => ({
  name,
  angaben: (heute: Datum): Angaben => ({
    name, art, ziel, plus: 0, start: fruehestens(plusTage(heute, 1)), tage: dauer, max: null, ...mehr,
  }),
})
export const VORLAGEN = [
  vorlage("Perfect Week", "taeglich", 20, 7),
  vorlage("Road to 1K", "zuerst", 1000, 30),
  vorlage("The Century", "zuerst", 100, 1),
  {
    name: "Weekend Warrior",
    angaben: (heute: Datum) => {
      const a = vorlage("Weekend Warrior", "meiste", 1, 2).angaben(heute)
      return { ...a, start: wochenende(a.start) }
    },
  },
  vorlage("Consistency", "taeglich", 30, 30),
  vorlage("Last One Standing", "taeglich", 10, 60, { plus: 5 }),
  vorlage("Teamwork", "gemeinsam", 10_000, 30),
  vorlage("Duell", "meiste", 1, 7, { max: 2 }),
]
