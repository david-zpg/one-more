import type { Best, BestZeile } from "./challenges"
import type { FeedbackStand } from "./feedback"
import type { GutPerson } from "./gutschrift"
import type { MeineGruppe } from "./gruppen"
import type { Satz } from "./saetze"
import type { Training } from "./statistik"
import type { Stand } from "./tage"
import type { Wettbewerb } from "./wettbewerbe"

/** Beides darf öffentlich sein: Die Datenbank erlaubt damit nur die freigegebenen Funktionen. */
const ADRESSE = "https://hsndipbpcktbjcotadth.supabase.co"
const SCHLUESSEL = "sb_publishable_lXH1oJmgqqwBwhRYWz_sKw_H2wh3hPr"

export type Konto = { name: string; code: string }
export type Gruppe = "januar" | "spaeter"
export type Zeile = {
  name: string
  gruppe: Gruppe
  serie: number
  gesamt: number
  heute: boolean
  ich: boolean
  /** Tag, an dem die Person ausgeschieden ist. */
  aus?: number | null
  /** Liegestütze heute, diese Woche, diesen Monat; satz ist der beste einzelne Satz. */
  tag?: number
  woche?: number
  monat?: number
  satz?: number
  /** Gutgeschriebene Tage, von Tag 1 an gezählt. */
  gut?: number[]
}
type Holen = (url: string, init: RequestInit) => Promise<Response>

export async function rufe<T>(funktion: string, angaben: object, holen: Holen = fetch): Promise<T> {
  let r: Response
  try {
    r = await holen(`${ADRESSE}/rest/v1/rpc/${funktion}`, {
      method: "POST",
      headers: { apikey: SCHLUESSEL, "Content-Type": "application/json" },
      body: JSON.stringify(angaben),
    })
  } catch {
    throw new Error("kein_netz")
  }
  const text = await r.text()
  let inhalt: unknown = null
  try {
    inhalt = text ? JSON.parse(text) : null
  } catch {
    throw new Error("server")
  }
  if (!r.ok) throw new Error((inhalt as { message?: string } | null)?.message ?? "server")
  return inhalt as T
}

const FEHLER: Record<string, string> = {
  name_vergeben: "Den Benutzernamen gibt es schon. Nimm einen anderen.",
  name_unerlaubt: "Dieser Name geht hier nicht. Nimm einen anderen.",
  passwort_ungueltig: "Das Passwort braucht mindestens 8 Zeichen und darf nicht länger als etwa 70 sein.",
  anmeldung_falsch: "Benutzername oder Passwort stimmt nicht.",
  zu_oft: "Das war zu oft falsch. Warte eine Viertelstunde und versuch es dann noch mal.",
  anmeldung_zu: "Neue Anmeldungen sind gerade geschlossen. Wer schon ein Konto hat, kommt weiter rein.",
  name_ungueltig: "Der Benutzername braucht 2 bis 20 Zeichen, nur Buchstaben, Ziffern, Leerzeichen, Punkt und Striche.",
  code_falsch: "Du bist auf diesem Handy abgemeldet. Melde dich unter „Mein Jahr“ neu an.",
  voll: "Es sind schon 1.000 Leute dabei, mehr geht gerade nicht.",
  angaben_falsch: "Prüfe deine Angaben. Im Namen gehen nur Buchstaben, Ziffern und einfache Satzzeichen.",
  zu_viele_challenges: "Du hast schon zehn laufende Challenges erstellt. Warte, bis eine beendet ist.",
  challenge_weg: "Diese Challenge gibt es nicht mehr.",
  challenge_voll: "Diese Challenge ist schon voll.",
  zu_spaet: "Der Einstieg ist nicht mehr möglich.",
  schon_begonnen: "Das geht nicht mehr, die Challenge hat schon begonnen.",
  einladung_falsch: "Diese Einladung gilt nicht mehr. Lass dir einen neuen Link schicken.",
  zu_viele_gruppen: "Du bist schon in zehn Gruppen, mehr geht nicht.",
  nicht_erlaubt: "Das darf nur, wer die Gruppe leitet oder die Challenge erstellt hat.",
  feedback_ungueltig: "Schreib einen Text mit höchstens 1000 Zeichen.",
  zu_viel_feedback: "Das war heute schon viel Feedback, danke! Morgen geht es weiter.",
  tag_ungueltig: "Dieser Tag lässt sich nicht mehr gutschreiben. Öffne die Seite noch mal.",
  name_unbekannt: "Diese Person ist nicht mehr dabei.",
  zu_viele: "Gerade melden sich sehr viele an. Versuch es in einer Stunde noch mal.",
  kein_netz: "Keine Verbindung. Prüfe dein Internet und versuch es noch mal.",
}
export const fehlerText = (e: unknown) =>
  FEHLER[e instanceof Error ? e.message : ""] ?? "Das hat nicht geklappt. Versuch es gleich noch mal."

const ZIELE = [1000, 2500, 5000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000]
/** Wer neu gestartet ist, steht in beiden Listen, zählt hier aber nur einmal. */
export const gesamtSumme = (alle: Zeile[]) =>
  [...new Map(alle.map((z) => [z.name, z.gesamt])).values()].reduce((a, b) => a + b, 0)

/** Gemeinsames Ziel aller: Ist eins erreicht, kommt das nächste. */
export const gruppenziel = (summe: number) =>
  ZIELE.find((z) => z > summe) ?? (Math.floor(summe / 1_000_000) + 1) * 1_000_000

/** Dieses Handy ist abgemeldet: Konto gelöscht oder Passwort geändert. */
export const istWeg = (e: unknown) => e instanceof Error && e.message === "code_falsch"

/** Zugang dieses Handys, 64 zufällige Bit. Er ersetzt nach dem Anmelden das Passwort, das nirgends gespeichert wird. */
export const neuerCode = () =>
  Array.from(crypto.getRandomValues(new Uint16Array(4)), (n) => n.toString(16).padStart(4, "0"))
    .join("-")
    .toUpperCase()

/** Falsche Passwörter meldet die Datenbank als Antwort, damit sie die Versuche mitzählen kann. */
async function mitPasswort<T>(funktion: string, angaben: object, holen?: Holen) {
  const r = await rufe<T & { fehler?: string }>(funktion, angaben, holen)
  if (r?.fehler) throw new Error(r.fehler)
  return r
}

export async function registriere(benutzer: string, passwort: string, code: string, einladung: string, holen?: Holen): Promise<Konto> {
  const name = benutzer.trim().replace(/ +/g, " ")
  await rufe("registrieren", { benutzer: name, passwort, code, einladung }, holen)
  return { name, code }
}

export async function meldeAn(benutzer: string, passwort: string, code: string, holen?: Holen): Promise<Konto> {
  const { name } = await mitPasswort<{ name: string }>("anmelden", { benutzer, passwort, code }, holen)
  return { name, code }
}

export async function setzePasswort(code: string, alt: string, neu: string, holen?: Holen): Promise<void> {
  await mitPasswort("passwort_setzen", { code, alt, neu }, holen)
}

/** Der Start des Kontos gilt. Frühere Tage auf dem Handy würden sonst jedes Tagesziel verschieben. */
export function verbinde(handy: Stand, konto: Stand): Stand {
  const start = konto.start ?? handy.start
  const tage = { ...konto.tage }
  for (const [d, n] of Object.entries(handy.tage))
    if (start && d >= start) tage[d] = Math.max(tage[d] ?? 0, n)
  return {
    start,
    tage,
    ...(konto.versuche?.length && { versuche: konto.versuche }),
    ...(konto.gutschriften?.length && { gutschriften: konto.gutschriften }),
  }
}

/** Schickt die Tage vom Handy und bekommt den gemeinsamen Stand zurück. */
export async function abgleichen(code: string, stand: Stand, holen?: Holen) {
  return rufe<Stand & { name: string; passwort?: boolean }>("abgleich", { code, neu: stand.tage }, holen)
}

export const holeTraining = (code: string) => rufe<Training>("training", { code })

export const holeGruppen = (code: string) => rufe<MeineGruppe[]>("gruppen", { code })

export const holeFeedback = (code: string) => rufe<FeedbackStand>("feedback", { code })

export const holeGutschriften = (code: string) => rufe<GutPerson[]>("gutschriften", { code })

export const holeWettbewerbe = (code: string) => rufe<Wettbewerb[]>("wettbewerbe", { code })

export const sendeSaetze = (code: string, neu: Satz[]) => rufe<null>("saetze", { code, neu })

/** War die Antwort verloren gegangen, hat der Neustart schon geklappt. */
export const starteNeu = (code: string) =>
  rufe<null>("neustart", { code }).catch((e: unknown) => {
    if (!(e instanceof Error && e.message === "noch_dabei")) throw e
  })

/** Schickt die eigenen Bestwerte und bekommt die der ganzen Gruppe zurück. */
export const holeBestwerte = (code: string, neu: Best) => rufe<BestZeile[]>("bestwerte", { code, neu })

/** Feste Zurufe statt freier Texte: So muss niemand Nachrichten prüfen. Nummer = Platz + 1. */
export const ZURUFE = ["💪", "🔥", "👏", "🚀", "⚡", "🏆", "🙌", "😅"]
/** Kennt der Online-Speicher die neuen noch nicht, gibt es nur die ersten vier. */
export const zurufWahl = (sorten = 4) => ZURUFE.slice(0, sorten)
export type Zurufe = { bekommen: { von: string; zuruf: number }[]; gesendet: Record<string, number>; sorten?: number }
export const holeZurufe = (code: string) => rufe<Zurufe>("zurufe", { code })
export const feuereAn = (code: string, wen: string, was: number) => rufe<null>("anfeuern", { code, wen, was })

export function zurufText(z: Zurufe["bekommen"]) {
  if (!z.length) return ""
  const namen = z.slice(0, 3).map((x) => `${x.von} ${ZURUFE[x.zuruf - 1] ?? ""}`.trim())
  if (z.length > 3) namen.push(`${z.length - 3} weitere`)
  const text = namen.length > 1 ? `${namen.slice(0, -1).join(", ")} und ${namen.at(-1)}` : namen[0]
  return `${text} ${z.length > 1 ? "feuern" : "feuert"} dich an.`
}

/** Die Einladung steht hinter # und wird deshalb beim Öffnen an keinen Server geschickt. */
export const gruppeAusAdresse = (hash: string) =>
  new URLSearchParams(hash.replace(/^#/, "")).get("gruppe") ?? ""

export function ladeKonto(text: string | null): Konto | null {
  try {
    const k = JSON.parse(text ?? "null") as Konto | null
    if (k && typeof k.name === "string" && typeof k.code === "string") return { name: k.name, code: k.code }
  } catch {
    // kaputte Daten: neu anmelden
  }
  return null
}

export type Wertung = "serie" | "tag" | "woche" | "monat" | "gesamt" | "satz"
export type Platz = Zeile & { platz: number }

export function platzieren(alle: Zeile[], gruppe: Gruppe, nach: Wertung): Platz[] {
  // Bei „Start 1. Januar“ sind alle gleichauf, die noch dabei sind. Ausgeschiedene stehen immer dahinter.
  const wert = (z: Zeile) =>
    nach !== "serie" ? (z[nach] ?? 0) : z.aus ? z.serie - 1000 : gruppe === "januar" ? 0 : z.serie
  const liste = alle
    .filter((z) =>
      nach === "serie"
        ? z.gruppe === gruppe
        : // Nach Anzahl gibt es nur eine Liste. Wer neu gestartet ist, steht darin mit dem aktuellen Versuch.
          (wert(z) > 0 || z.ich) && !(z.aus && alle.some((x) => x !== z && x.name === z.name && x.gruppe === "spaeter"))
    )
    .sort((a, b) => wert(b) - wert(a) || (b[nach] ?? 0) - (a[nach] ?? 0) || a.name.localeCompare(b.name, "de"))
  return liste.map((z) => ({ ...z, platz: liste.findIndex((x) => wert(x) === wert(z)) + 1 }))
}

/** Der eigene Platz und was zum nächsten fehlt. */
export function abstand(liste: Platz[], nach: Wertung) {
  const ich = liste.find((z) => z.ich)
  if (!ich) return ""
  const text = `Du bist auf Platz ${ich.platz}.`
  const vor = liste.filter((z) => z.platz < ich.platz).at(-1)
  if (!vor || (nach === "serie" && ich.aus)) return text
  const fehlt = (vor[nach] ?? 0) - (ich[nach] ?? 0)
  const menge = nach === "serie" ? `${fehlt} ${fehlt === 1 ? "Tag" : "Tage"}` : fehlt.toLocaleString("de-DE")
  return `${text} Noch ${menge} bis Platz ${vor.platz}.`
}

export function tagesstand(z: Zeile) {
  if (z.aus) return `ausgeschieden an Tag ${z.aus}`
  if (z.heute) return "heute geschafft"
  if (z.serie >= 365) return "alle 365 Tage geschafft"
  return z.tag === undefined ? "" : `heute ${z.tag} von ${z.serie + 1}`
}
