import type { State, WarnCode } from "../features/rep-counter/domain/types"
import type { SessionStatus } from "../features/rep-counter/ui/use-rep-session"

const FEHLER: Record<string, string> = {
  NotAllowedError:
    "Die Kamera ist gesperrt. Erlaube sie in den Browser-Einstellungen und lade die Seite neu.",
  NotFoundError: "Ich finde keine Kamera an diesem Gerät.",
  NotReadableError:
    "Eine andere App benutzt gerade die Kamera. Schließe sie und versuch es noch mal.",
}

export function kameraFehler(e: unknown): string {
  // DOMException ist nicht in jedem Browser ein Error, deshalb nur auf die Felder schauen.
  const { name = "", message = "" } = (e ?? {}) as { name?: string; message?: string }
  if (name in FEHLER) return FEHLER[name]
  if (/mediaDevices|getUserMedia/.test(message))
    return "Die Kamera geht nur über eine sichere Adresse (https)."
  return "Das hat nicht geklappt. Prüfe deine Internetverbindung und lade die Seite neu."
}

export function hinweis(status: SessionStatus, state: State, grund: WarnCode | null): string {
  if (status === "loading") return "Kamera startet …"
  if (status === "ended") return "Die Kamera wurde unterbrochen. Tippe auf Fertig und starte neu."
  if (status !== "running") return ""
  if (grund === "knees" && state !== "LOST") return "Knie hoch! Auf den Knien zählt es nicht."
  if (grund === "legs" && state !== "LOST")
    return "Dreh dich etwas schräg, ich muss deine Beine sehen."
  switch (state) {
    case "IDLE":
      return "Streck die Arme, dann geht es los."
    case "DOWN":
      return "Hoch!"
    case "READY":
    case "UP":
      return "Runter!"
    case "LOST":
      return grund === "not_plank"
        ? "Geh in die Liegestützposition."
        : "Arme und Beine müssen im Bild sein."
  }
}
