import { describe, expect, it } from "vitest"
import { hinweis, kameraFehler } from "./texte"

describe("kameraFehler", () => {
  it.each([
    ["NotAllowedError", "Die Kamera ist gesperrt. So gibst du sie frei:"],
    ["NotFoundError", "Ich finde keine Kamera an diesem Gerät."],
    ["NotReadableError", "Eine andere App benutzt gerade die Kamera. Schließe sie und versuch es noch mal."],
  ])("erklärt %s", (name, text) => expect(kameraFehler(new DOMException("", name))).toBe(text))

  it("erklärt eine Seite ohne https", () => {
    const text = "Die Kamera geht nur über eine sichere Adresse (https)."
    expect(kameraFehler(new TypeError("mediaDevices undefined"))).toBe(text)
    expect(
      kameraFehler(new TypeError("Cannot read properties of undefined (reading 'getUserMedia')"))
    ).toBe(text)
  })

  it("schiebt einen Ladefehler nicht auf https", () =>
    expect(kameraFehler(new TypeError("Failed to fetch"))).toBe(
      "Das hat nicht geklappt. Prüfe deine Internetverbindung und lade die Seite neu."
    ))
})

describe("hinweis", () => {
  it.each([
    ["LOST", "not_plank", "Geh in die Liegestützposition."],
    ["LOST", "low_visibility", "Arme und Beine müssen im Bild sein."],
    ["READY", "knees", "Knie hoch! Auf den Knien zählt es nicht."],
    ["DOWN", "knees", "Knie hoch! Auf den Knien zählt es nicht."],
    ["LOST", "knees", "Arme und Beine müssen im Bild sein."],
    ["IDLE", null, "Streck die Arme, dann geht es los."],
    ["DOWN", null, "Hoch!"],
    ["READY", null, "Runter!"],
    ["UP", null, "Runter!"],
  ] as const)("%s / %s", (state, grund, text) =>
    expect(hinweis("running", state, grund)).toBe(text)
  )
  it("sagt, wenn die Kamera unterbrochen wurde", () =>
    expect(hinweis("ended", "READY", null)).toBe("Die Kamera wurde unterbrochen. Tippe auf Fertig und starte neu."))
  it("zeigt beim Laden, dass die Kamera startet", () =>
    expect(hinweis("loading", "IDLE", null)).toBe("Kamera startet …"))
  it("zeigt den Fortschritt, bis alles geladen ist", () => {
    expect(hinweis("loading", "IDLE", null, 0.439)).toBe("Zähler lädt: 43 %. Beim ersten Mal dauert es etwas.")
    expect(hinweis("loading", "IDLE", null, 1)).toBe("Kamera startet …")
  })
})
