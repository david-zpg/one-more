import { mkdirSync, writeFileSync } from "node:fs"
import type { IncomingMessage, ServerResponse } from "node:http"
import { join } from "node:path"
import type { Plugin } from "vite"
import { pruefeAufnahme } from "./src/zaehlen/aufnahme-daten"

const MAX_BYTES = 20 * 1024 * 1024

/** Nimmt eine Testaufnahme entgegen. Der Dateiname entsteht nur hier, nie aus der Anfrage. */
export function empfangeAufnahme(ordner: string, maxBytes = MAX_BYTES) {
  return (req: IncomingMessage, res: ServerResponse) => {
    const antwort = (status: number) => {
      res.statusCode = status
      res.end()
    }
    if (req.method !== "POST") return antwort(405)
    const teile: Buffer[] = []
    let groesse = 0
    req.on("data", (teil: Buffer) => {
      groesse += teil.length
      if (groesse <= maxBytes) teile.push(teil)
      else teile.length = 0
    })
    req.on("end", () => {
      if (groesse > maxBytes) return antwort(413)
      let aufnahme
      try {
        aufnahme = pruefeAufnahme(JSON.parse(Buffer.concat(teile).toString("utf8")))
      } catch {
        aufnahme = null
      }
      if (!aufnahme) return antwort(400)
      mkdirSync(ordner, { recursive: true })
      const name = new Date().toISOString().replace(/[:.]/g, "-")
      writeFileSync(join(ordner, `${name}.json`), JSON.stringify(aufnahme))
      antwort(204)
    })
  }
}

/** Nur im Entwicklungsserver, nie in der fertigen App. */
export function aufnahmePlugin(): Plugin {
  return {
    name: "testaufnahmen",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/liegestuetze/__aufnahme", empfangeAufnahme("aufnahmen"))
    },
  }
}
