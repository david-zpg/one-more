import { describe, expect, it } from "vitest"
import { fremderBrowser, kameraSchritte, startbildschirmSchritte } from "./hilfe"

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) "
const SAFARI = IPHONE + "Version/18.1 Mobile/15E148 Safari/604.1"
const CHROME_IOS = IPHONE + "CriOS/131.0 Mobile/15E148 Safari/604.1"
const CHROME = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
const SAMSUNG = CHROME.replace("Chrome/", "SamsungBrowser/27.0 Chrome/")
const FIREFOX = "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0"

describe("fremderBrowser", () => {
  it("erkennt eingebaute Browser und nennt den richtigen", () => {
    expect(fremderBrowser(IPHONE + "Mobile/15E148 Instagram 360.0.0")).toBe("Safari")
    expect(fremderBrowser(IPHONE + "Mobile/15E148 [FBAN/FBIOS;FBAV/490.0]")).toBe("Safari")
    expect(fremderBrowser(CHROME + " Instagram 360.0.0 Android")).toBe("Chrome")
    expect(fremderBrowser(CHROME + " musical_ly_2023 BytedanceWebview/d8a21c6")).toBe("Chrome")
    expect(fremderBrowser("Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Version/4.0 Chrome/131.0 Mobile Safari/537.36")).toBe("Chrome")
  })
  it("lässt normale Browser in Ruhe", () => {
    for (const k of [SAFARI, CHROME_IOS, CHROME, SAMSUNG, FIREFOX, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0"]) expect(fremderBrowser(k)).toBeNull()
  })
})

it("kameraSchritte passt zum Handy und Browser", () => {
  expect(kameraSchritte(SAFARI).join(" ")).toContain("Website-Einstellungen")
  expect(kameraSchritte(CHROME_IOS).join(" ")).toContain("Chrome")
  expect(kameraSchritte(CHROME).join(" ")).toContain("Berechtigungen")
  for (const k of [SAFARI, CHROME_IOS, CHROME, SAMSUNG, FIREFOX, "sonstwas"]) expect(kameraSchritte(k).length).toBeGreaterThan(1)
})

it("startbildschirmSchritte unterscheidet iPhone, Android und Rechner", () => {
  expect(startbildschirmSchritte(SAFARI).join(" ")).toContain("Zum Home-Bildschirm")
  expect(startbildschirmSchritte(CHROME).join(" ")).toContain("Startbildschirm")
  expect(startbildschirmSchritte("Mozilla/5.0 (Windows NT 10.0)")).toEqual([])
})
