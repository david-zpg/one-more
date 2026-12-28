import { gruppeAusAdresse, tagesstand } from "./online"
import type { Zeile } from "./online"
import type { Datum } from "./tage"

export type Mitglied = { name: string; ich: boolean; leitung: boolean }
export type MeineGruppe = {
  id: string
  name: string
  einladung: string
  /** Leite ich sie? */
  leitung: boolean
  leute: Mitglied[]
  rekorde: {
    satz: { name: string; wert: number } | null
    tag: { name: string; wert: number; datum: Datum } | null
    gemeinsam: { wert: number; datum: Datum } | null
  }
}
export type EinladungInfo = { name: string; leute: number; dabei: boolean }

/** Nimmt den ganzen Link oder nur den Code. */
export function einladungAus(text: string) {
  const raute = text.indexOf("#")
  if (raute >= 0) return gruppeAusAdresse(text.slice(raute).trim())
  return /:\/\//.test(text) ? "" : text.trim()
}

const kern = (code: string) => code.replace(/[^0-9a-z]/gi, "").toUpperCase()
/** Die Gruppe, zu der eine Einladung führt, egal wie der Code geschrieben ist. */
export const gruppeZu = (gruppen: MeineGruppe[], einladung: string) => gruppen.find((g) => kern(g.einladung) === kern(einladung))

/** Der Code steht hinter #, so sieht ihn beim Öffnen kein Server. */
export const einladungsLink = (code: string, seite = `${location.origin}${import.meta.env.BASE_URL}`) => `${seite}#gruppe=${code}`

export function nurGruppe(zeilen: Zeile[], gruppe: MeineGruppe | null) {
  if (!gruppe) return zeilen
  const namen = new Set(gruppe.leute.map((p) => p.name))
  return zeilen.filter((z) => namen.has(z.name))
}

export function standHeute(zeilen: Zeile[], gruppe: MeineGruppe) {
  return gruppe.leute
    .map((p) => {
      const eigene = zeilen.filter((z) => z.name === p.name)
      // Nach einem Neustart gibt es zwei Zeilen, dann zählt der laufende Versuch.
      const z = eigene.find((x) => !x.aus) ?? eigene[0]
      const anteil = !z || z.aus ? 0 : z.heute || z.serie >= 365 ? 1 : Math.min(1, (z.tag ?? 0) / (z.serie + 1))
      return { ...p, text: z ? tagesstand(z) : "", anteil }
    })
    .sort((a, b) => b.anteil - a.anteil || a.name.localeCompare(b.name, "de"))
}
