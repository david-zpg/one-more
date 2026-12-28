import { PLUS, WORT, ZEICHEN } from "./logo-pfade"
import { TAGE } from "./tage"
import type { Lage } from "./tage"

export type Format = "story" | "quadrat"
/** „voll“ füllt die Stufe grün, sonst steht sie noch bevor. */
export type Inhalt = { titel: string; text: string; stufe: number; voll: boolean }

const MOTTO = "365 Tage, jeden Tag einer mehr"

/** Was auf dem Bild steht; null, wenn es nichts zu zeigen gibt. */
export function bildInhalt(l: Lage): Inhalt | null {
  if (l.phase === "vorher") return { titel: "Ich bin dabei", text: "Ab 1. Januar jeden Tag einer mehr", stufe: 1, voll: false }
  const gesamt = `${l.gesamt.toLocaleString("de-DE")} Liegestütze`
  if (l.phase === "vorbei") return { titel: "365 Tage geschafft", text: `${gesamt} in einem Jahr`, stufe: TAGE, voll: true }
  if (l.phase === "aus") {
    const n = l.tag - 1
    return n ? { titel: `${n} ${n === 1 ? "Stufe" : "Stufen"} geschafft`, text: `${gesamt} insgesamt`, stufe: n, voll: true } : null
  }
  if (!l.serie) return { titel: "Ich bin dabei", text: MOTTO, stufe: 1, voll: false }
  const text = l.serie > 1 ? `${l.serie} Tage in Folge, ${gesamt} insgesamt` : MOTTO
  return { titel: `Stufe ${l.serie} geschafft`, text, stufe: l.serie, voll: true }
}

const NACHT = "#020f1f"
const GRUEN = "#b0ff12"
const RAND = 90
/** Neigung der Stufen wie in der App: 19 Grad. */
const SCHRAEG = Math.tan((19 * Math.PI) / 180)

export const GROESSE: Record<Format, [number, number]> = { story: [1080, 1920], quadrat: [1080, 1080] }

/** Bricht an Leerzeichen um, damit keine Zeile breiter als das Bild wird. */
function zeilen(c: CanvasRenderingContext2D, text: string, breite: number) {
  const r: string[] = []
  for (const wort of text.split(" ")) {
    const mit = r.length ? `${r.at(-1)} ${wort}` : wort
    if (r.length && c.measureText(mit).width <= breite) r[r.length - 1] = mit
    else r.push(wort)
  }
  return r
}

export function zeichne(c: CanvasRenderingContext2D, format: Format, { titel, text, stufe, voll }: Inhalt) {
  const [B, H] = GROESSE[format]
  const story = format === "story"
  const familie = getComputedStyle(document.documentElement).fontFamily || "sans-serif"
  c.fillStyle = NACHT
  c.fillRect(0, 0, B, H)

  // Bei Storys liegen oben und unten Knöpfe über dem Bild, deshalb beginnt der Text tiefer.
  const oben = story ? 270 : 80
  const hoehe = story ? 100 : 80
  const pfad = (d: string, x: number, y: number, faktor: number, vonX: number, vonY: number, farbe: string) => {
    c.save()
    c.translate(x, y)
    c.scale(faktor, faktor)
    c.translate(-vonX, -vonY)
    c.fillStyle = farbe
    c.fill(new Path2D(d), "evenodd")
    c.restore()
  }
  const f = hoehe / 420
  pfad(ZEICHEN, RAND, oben, f, 355, 325, "#fff")
  pfad(PLUS, RAND, oben, f, 355, 325, GRUEN)
  const wort = (hoehe * 0.5) / 130
  pfad(WORT, RAND + 582 * f + 30, oben + hoehe * 0.27, wort, 112, 800, "#fff")

  c.textBaseline = "alphabetic"
  c.textAlign = "left"
  c.fillStyle = "#fff"
  const gross = story ? 140 : 112
  c.font = `italic 900 ${gross}px ${familie}`
  let y = oben + hoehe + (story ? 70 : 40)
  for (const zeile of zeilen(c, titel, B - 2 * RAND)) c.fillText(zeile, RAND, (y += gross))
  const klein = story ? 52 : 44
  c.font = `600 ${klein}px ${familie}`
  c.fillStyle = "#a9b8cc"
  y += 30
  for (const zeile of zeilen(c, text, B - 2 * RAND)) c.fillText(zeile, RAND, (y += klein * 1.3))

  // Die Treppe füllt den Rest und läuft an beiden Seiten aus dem Bild.
  const platz = H - y - (story ? 90 : 60)
  const luecke = 14
  const schmal = 74
  const breit = 270
  const rechts = B - RAND - breit - (story ? 180 : 120)
  // In den ersten Tagen beginnt die Treppe links, sonst wäre dort alles leer.
  const mitte = Math.min(rechts, 20 + (stufe - 1) * (schmal + luecke))
  const tiefer = (rechts - mitte) / (schmal + luecke)
  for (let i = -14; i <= 10; i++) {
    const tag = stufe + i
    if (tag < 1 || tag > TAGE) continue
    const h = platz * Math.min(1, (story ? 0.8 : 0.74) + (i - tiefer) * 0.055)
    const x = i <= 0 ? mitte + i * (schmal + luecke) : mitte + breit + luecke + (i - 1) * (schmal + luecke)
    const b = i ? schmal : breit
    c.beginPath()
    c.moveTo(x, H)
    c.lineTo(x + h * SCHRAEG, H - h)
    c.lineTo(x + h * SCHRAEG + b, H - h)
    c.lineTo(x + b, H)
    c.fillStyle = i < 0 ? "#fff" : i === 0 && voll ? GRUEN : "#1a2f4a"
    c.fill()
    if (i) continue
    const zahl = String(tag)
    c.font = `italic 900 ${zahl.length > 2 ? 128 : 170}px ${familie}`
    c.fillStyle = voll ? NACHT : "#fff"
    c.textAlign = "center"
    c.fillText(zahl, x + b / 2 + (h - 125) * SCHRAEG, H - h + 180)
  }
}

export async function erstelleBild(format: Format, inhalt: Inhalt): Promise<File> {
  const leinwand = document.createElement("canvas")
  ;[leinwand.width, leinwand.height] = GROESSE[format]
  const c = leinwand.getContext("2d")
  if (!c) throw new Error("keine Leinwand")
  zeichne(c, format, inhalt)
  const blob = await new Promise<Blob | null>((ok) => leinwand.toBlob(ok, "image/png"))
  if (!blob) throw new Error("kein Bild")
  return new File([blob], `one-more-${format}.png`, { type: "image/png" })
}
