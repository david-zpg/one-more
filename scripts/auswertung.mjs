import { existsSync, readdirSync, readFileSync } from "node:fs"
import { runnerImport } from "vite"

const { module } = await runnerImport("./src/zaehlen/aufnahme-daten.ts")
const dateien = existsSync("aufnahmen") ? readdirSync("aufnahmen").filter((d) => /\.(json|txt)$/.test(d)) : []
if (!dateien.length) console.log("Noch keine Aufnahmen.")
for (const datei of dateien) {
  const aufnahme = module.pruefeAufnahme(JSON.parse(readFileSync(`aufnahmen/${datei}`, "utf8")))
  if (!aufnahme) {
    console.log(`${datei}: ungültig`)
    continue
  }
  const { gezaehlt, echt, abweichung } = module.auswerten(aufnahme)
  console.log(
    `${abweichung === null ? "offen " : abweichung === 0 ? "ok    " : "FALSCH"} gezählt ${gezaehlt}, echt ${echt ?? "?"} | ${aufnahme.frames.length} Bilder | ${aufnahme.art} | ${aufnahme.notiz} | ${datei}`
  )
}
