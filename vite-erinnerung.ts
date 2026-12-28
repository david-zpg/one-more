import type { Plugin } from "vite"
import { dateiname, kalender, ZEITEN } from "./src/challenge/erinnerung"

/** Legt für jede Uhrzeit eine Kalenderdatei neben die App. */
export const erinnerungPlugin = (): Plugin => ({
  name: "erinnerung",
  generateBundle() {
    for (const zeit of ZEITEN)
      this.emitFile({ type: "asset", fileName: dateiname(zeit), source: kalender(zeit) })
  },
  configureServer(server) {
    server.middlewares.use(server.config.base, (anfrage, antwort, weiter) => {
      const zeit = ZEITEN.find((z) => anfrage.url === `/${dateiname(z)}`)
      if (!zeit) return weiter()
      antwort.setHeader("Content-Type", "text/calendar; charset=utf-8")
      antwort.end(kalender(zeit))
    })
  },
})
