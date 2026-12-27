import type { Frame } from "../features/rep-counter/domain/types"
import { baueAufnahme } from "./aufnahme-daten"

/** Körperpunkte eines Satzes als Textdatei (.json lassen manche Handys nicht teilen). */
export function testdatei(
  frames: Frame[],
  echt: number,
  gezaehlt: number,
  geraet: string,
  jetzt = new Date()
): File {
  const zeit = jetzt.toISOString().slice(0, 19).replaceAll(":", "-")
  const aufnahme = baueAufnahme(frames, echt, `am Handy gezählt: ${gezaehlt} | ${geraet}`)
  return new File([JSON.stringify(aufnahme)], `liegestuetze-test-${zeit}.txt`, {
    type: "text/plain",
  })
}

export function ladeHerunter(datei: File): void {
  const url = URL.createObjectURL(datei)
  const a = document.createElement("a")
  a.href = url
  a.download = datei.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

type Teiler = { canShare?: (d: ShareData) => boolean; share?: (d: ShareData) => Promise<void> }

/** Öffnet das Teilen-Menü des Handys. Muss direkt aus einem Tipp heraus aufgerufen werden. */
export async function teileDatei(
  datei: File,
  teiler: Teiler = navigator,
  laden: (d: File) => void = ladeHerunter
): Promise<"geteilt" | "gespeichert" | "abgebrochen"> {
  const daten = { files: [datei] }
  if (teiler.share && teiler.canShare?.(daten)) {
    try {
      await teiler.share(daten)
      return "geteilt"
    } catch (e) {
      if ((e as { name?: string }).name === "AbortError") return "abgebrochen"
    }
  }
  laden(datei)
  return "gespeichert"
}
