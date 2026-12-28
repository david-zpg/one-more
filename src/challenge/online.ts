import type { Datum, Stand } from "./tage"

/** Beides darf öffentlich sein: Die Datenbank erlaubt damit nur vier Funktionen. */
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
  name_vergeben: "Den Spitznamen gibt es schon. Nimm einen anderen.",
  name_ungueltig: "Der Spitzname braucht 2 bis 20 Zeichen, nur Buchstaben, Ziffern, Leerzeichen, Punkt und Striche.",
  gruppe_falsch: "Der Gruppencode stimmt nicht. Öffne am besten noch mal den Einladungslink.",
  code_falsch: "Diesen Code kenne ich nicht. Prüfe, ob du dich vertippt hast.",
  voll: "Die Gruppe ist voll.",
  kein_netz: "Keine Verbindung. Prüfe dein Internet und versuch es noch mal.",
}
export const fehlerText = (e: unknown) =>
  FEHLER[e instanceof Error ? e.message : ""] ?? "Das hat nicht geklappt. Versuch es gleich noch mal."

export function verbinde(a: Stand, b: Stand): Stand {
  const tage = { ...a.tage }
  for (const [d, n] of Object.entries(b.tage)) tage[d] = Math.max(tage[d] ?? 0, n)
  return { start: [a.start, b.start].filter((s) => s !== null).sort()[0] ?? null, tage }
}

/** Schickt die letzten Tage und bekommt den gemeinsamen Stand zurück. */
export async function abgleichen(code: string, stand: Stand, heute: Datum, holen?: Holen) {
  const grenze = new Date(Date.parse(`${heute}T00:00:00Z`) - 7 * 864e5).toISOString().slice(0, 10)
  const neu = Object.fromEntries(Object.entries(stand.tage).filter(([d]) => d >= grenze))
  return rufe<Stand & { name: string }>("abgleich", { code, neu }, holen)
}

/** Der Gruppencode steht hinter # und wird deshalb beim Öffnen an keinen Server geschickt. */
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

export function platzieren(alle: Zeile[], gruppe: Gruppe, nach: "serie" | "gesamt") {
  const liste = alle
    .filter((z) => z.gruppe === gruppe)
    .sort((a, b) => b[nach] - a[nach] || a.name.localeCompare(b.name, "de"))
  return liste.map((z) => ({ ...z, platz: liste.findIndex((x) => x[nach] === z[nach]) + 1 }))
}
