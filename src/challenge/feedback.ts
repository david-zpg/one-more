export type FeedbackArt = "problem" | "idee" | "sonstiges"
export const FEEDBACK_ARTEN: [FeedbackArt, string][] = [
  ["problem", "Problem"],
  ["idee", "Idee"],
  ["sonstiges", "Sonstiges"],
]
export const MAX_TEXT = 1000

/** Eine Rückmeldung, wie sie im Postfach ankommt. */
export type Post = {
  id: string
  von: string
  art: FeedbackArt
  inhalt: string
  geraet: string
  version: string
  am: string
  gelesen: boolean
  antwort: string | null
  erledigt: boolean
}
/** Eine eigene Rückmeldung; neu heißt: Die Antwort ist noch ungelesen. */
export type Eigene = {
  id: string
  art: FeedbackArt
  inhalt: string
  am: string
  antwort: string | null
  neu: boolean
  erledigt: boolean
}
/** Das Postfach bekommt nur, wer dafür zuständig ist. Bei allen anderen ist es null. */
export type FeedbackStand = { postfach: Post[] | null; meine: Eigene[] }

export type FeedbackAktion =
  | { fn: "feedback_senden"; neu: { id: string; art: FeedbackArt; inhalt: string; geraet: string; version: string } }
  | { fn: "feedback_bearbeiten"; welche: string; was: "antwort" | "erledigt" | "offen"; wert: string }
  | { fn: "feedback_gelesen"; welche: string[] }

/** Setzt der Bau ein, siehe vite.config.ts. */
export const VERSION: string = import.meta.env.VITE_VERSION ?? "Testserver"

type Zusatz = { model?: string; platformVersion?: string }

export function geraetText(kennung: string, zusatz: Zusatz = {}) {
  const teile: string[] = []
  const ios = kennung.match(/\((iPhone|iPad)[^)]*? OS (\d+(?:_\d+)?)/)
  const android = kennung.match(/Android (\d+)(?:; ([^;)]+))?/)
  if (ios) teile.push(ios[1], `iOS ${ios[2].replace("_", ".")}`)
  else if (android) {
    // Chrome verrät von sich aus nur „Android 10; K“, egal welches Handy es ist.
    const verkuerzt = android[2] === "K"
    const modell = zusatz.model || (verkuerzt ? "" : android[2])
    const nummer = zusatz.platformVersion?.split(".")[0] || (verkuerzt ? "" : android[1])
    if (modell) teile.push(modell)
    teile.push(nummer ? `Android ${nummer}` : "Android")
  } else return kennung.slice(0, 300)
  const browser: [RegExp, string][] = [
    [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
    [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
    [/Edg(?:A|iOS)\/(\d+)/, "Edge"],
    [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
  ]
  const treffer = browser.map(([muster, name]) => [kennung.match(muster)?.[1], name]).find(([nr]) => nr)
  if (treffer) teile.push(`${treffer[1]} ${treffer[0]}`)
  else if (kennung.includes("Safari/")) teile.push("Safari")
  return teile.join(", ")
}

/** Fragt Chrome auf Android zusätzlich nach Modell und Version. */
export async function geraet() {
  const daten = (navigator as { userAgentData?: { getHighEntropyValues?: (was: string[]) => Promise<Zusatz> } }).userAgentData
  const zusatz = await daten?.getHighEntropyValues?.(["model", "platformVersion"]).catch(() => undefined)
  return geraetText(navigator.userAgent, zusatz)
}

/** Was auf der Startseite steht, wenn es etwas Neues gibt. */
export function hinweis(f: FeedbackStand | null): { ziel: "postfach" | "feedback"; text: string } | null {
  const neue = f?.postfach?.filter((p) => !p.gelesen).length ?? 0
  if (neue) return { ziel: "postfach", text: `${neue} neue ${neue === 1 ? "Rückmeldung" : "Rückmeldungen"}` }
  return f?.meine.some((m) => m.neu) ? { ziel: "feedback", text: "Antwort auf dein Feedback" } : null
}

export const sortiert = (alle: Post[], erledigt: boolean) =>
  alle.filter((p) => p.erledigt === erledigt).sort((a, b) => Date.parse(b.am) - Date.parse(a.am))

export const artName = (art: FeedbackArt) => FEEDBACK_ARTEN.find(([a]) => a === art)?.[1] ?? art

export function zeitText(am: string) {
  const d = new Date(am)
  const zone = { timeZone: "Europe/Berlin" }
  const tag = d.toLocaleDateString("de-DE", { ...zone, day: "numeric", month: "numeric", year: "numeric" })
  return `${tag}, ${d.toLocaleTimeString("de-DE", { ...zone, hour: "2-digit", minute: "2-digit" })} Uhr`
}

/** Zum Weitergeben an die Entwicklung, deshalb ohne Namen. */
export const kopierText = (p: Post) =>
  `${artName(p.art)} vom ${zeitText(p.am)}\n${p.inhalt}\n\nGerät: ${p.geraet}\nApp-Version: ${p.version}`
