const istIphone = (kennung: string) => /iPhone|iPad|iPod/.test(kennung)

/** Browser in anderen Apps geben die Kamera oft nicht frei. Liefert dann den Browser, der es kann. */
export function fremderBrowser(kennung: string): "Safari" | "Chrome" | null {
  if (!/Instagram|FBAN|FBAV|FB_IAB|musical_ly|Bytedance|TikTok|Snapchat|LinkedInApp|Pinterest|; wv\)/.test(kennung)) return null
  return istIphone(kennung) ? "Safari" : "Chrome"
}

/** So gibt man eine gesperrte Kamera wieder frei. */
export function kameraSchritte(kennung: string): string[] {
  if (istIphone(kennung)) {
    const app = kennung.includes("CriOS") ? "Chrome" : kennung.includes("FxiOS") ? "Firefox" : kennung.includes("EdgiOS") ? "Edge" : null
    if (app) return ["Öffne die iPhone-Einstellungen.", `Such dort nach ${app} und tippe darauf.`, "Schalte „Kamera“ ein.", "Komm hierher zurück und versuch es noch mal."]
    return [
      "Tippe in der Adressleiste auf das Symbol neben der Adresse.",
      "Öffne „Website-Einstellungen“, manchmal erst über die drei Punkte.",
      "Stell „Kamera“ auf „Erlauben“ und versuch es noch mal.",
    ]
  }
  if (/Android/.test(kennung)) {
    const app = kennung.includes("SamsungBrowser") ? "Samsung Internet" : kennung.includes("Firefox") ? "Firefox" : "Chrome"
    return [
      "Tippe in der Adressleiste auf das Symbol neben der Adresse.",
      "Öffne „Berechtigungen“ und erlaube die Kamera.",
      `Steht dort nichts? Dann in den Handy-Einstellungen unter Apps, ${app}, Berechtigungen.`,
      "Komm hierher zurück und versuch es noch mal.",
    ]
  }
  return ["Klick auf das Symbol neben der Adresse.", "Erlaube die Kamera und versuch es noch mal."]
}

export function startbildschirmSchritte(kennung: string): string[] {
  if (istIphone(kennung))
    return [
      "Tippe auf das Teilen-Symbol, das Quadrat mit dem Pfeil nach oben.",
      "Wähl „Zum Home-Bildschirm“.",
      "Steht dort „Als Web-App öffnen“, schalte es aus. Sonst musst du dich dort neu anmelden.",
      "Tippe auf „Hinzufügen“.",
    ]
  if (/Android/.test(kennung)) return ["Öffne das Menü des Browsers, meist drei Punkte oder Striche.", "Wähl „Zum Startbildschirm hinzufügen“.", "Bestätige mit „Hinzufügen“."]
  return []
}

export const ZAEHL_TIPPS = [
  "Dein ganzer Körper ist im Bild, auch Hände und Füße.",
  "Das Handy steht etwa 2 m entfernt schräg vor dir.",
  "Es ist hell, und das Licht kommt nicht von hinten.",
  "Deine Kleidung hebt sich vom Boden ab und ist nicht zu weit.",
  "Geh tief runter und streck oben die Arme ganz. Die Knie bleiben oben.",
  "Nur eine Person ist im Bild.",
]
