import { expect, it } from "vitest"
import { geraetText, hinweis, kopierText, sortiert } from "./feedback"
import type { Post } from "./feedback"

const post = (mehr: Partial<Post> = {}): Post => ({
  id: "1", von: "Bert", art: "problem", inhalt: "Zählt doppelt", geraet: "Pixel 9, Android 15, Chrome 131", version: "2026-12-29 abc1234",
  am: "2027-01-02T10:05:00+00:00", gelesen: false, antwort: null, erledigt: false, ...mehr,
})
const eigene = (neu: boolean) => ({ id: "2", art: "idee" as const, inhalt: "x", am: "2027-01-02T10:05:00+00:00", antwort: neu ? "Danke" : null, neu, erledigt: false })

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"

it("geraetText macht aus der Browserkennung etwas Lesbares", () => {
  expect(geraetText(IPHONE)).toBe("iPhone, iOS 18.1, Safari")
  expect(geraetText(IPHONE.replace("Version/18.1", "CriOS/131.0"))).toBe("iPhone, iOS 18.1, Chrome 131")
  expect(geraetText(ANDROID, { model: "Pixel 9", platformVersion: "15.0.0" })).toBe("Pixel 9, Android 15, Chrome 131")
  // Ohne Zusatzangaben sagt Chrome immer „Android 10; K“. Das wäre falsch, also weglassen.
  expect(geraetText(ANDROID)).toBe("Android, Chrome 131")
  expect(geraetText(ANDROID.replace("Android 10; K", "Android 14; SM-S911B").replace("Chrome/", "SamsungBrowser/27.0 Chrome/"))).toBe("SM-S911B, Android 14, Samsung Internet 27")
  expect(geraetText("Etwas anderes")).toBe("Etwas anderes")
})

it("hinweis nennt neue Rückmeldungen oder neue Antworten", () => {
  expect(hinweis(null)).toBeNull()
  expect(hinweis({ postfach: null, meine: [eigene(false)] })).toBeNull()
  expect(hinweis({ postfach: [post({ gelesen: true })], meine: [] })).toBeNull()
  expect(hinweis({ postfach: [post()], meine: [] })).toEqual({ ziel: "postfach", text: "1 neue Rückmeldung" })
  expect(hinweis({ postfach: [post(), post()], meine: [eigene(true)] })).toEqual({ ziel: "postfach", text: "2 neue Rückmeldungen" })
  expect(hinweis({ postfach: null, meine: [eigene(true)] })).toEqual({ ziel: "feedback", text: "Antwort auf dein Feedback" })
})

it("sortiert trennt Offenes von Erledigtem, Neues zuerst", () => {
  const alle = [post({ id: "alt", am: "2027-01-01T10:00:00Z" }), post({ id: "neu", am: "2027-01-03T10:00:00Z" }), post({ id: "fertig", erledigt: true })]
  expect(sortiert(alle, false).map((p) => p.id)).toEqual(["neu", "alt"])
  expect(sortiert(alle, true).map((p) => p.id)).toEqual(["fertig"])
})

it("kopierText enthält alles zum Weitergeben, aber keinen Namen", () => {
  const text = kopierText(post())
  expect(text).toBe("Problem vom 2.1.2027, 11:05 Uhr\nZählt doppelt\n\nGerät: Pixel 9, Android 15, Chrome 131\nApp-Version: 2026-12-29 abc1234")
  expect(text).not.toContain("Bert")
})
