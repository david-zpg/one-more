type Holen = (url: string) => Promise<Response>

/**
 * Lädt Dateien und meldet den Anteil von 0 bis 1. Die Größen stehen fest dabei: Der Server
 * nennt nur die gepackte Größe, im Browser kommen aber die ausgepackten Stücke an.
 */
export async function lade(dateien: [url: string, groesse: number][], onAnteil: (anteil: number) => void, holen: Holen = (u) => fetch(u)) {
  const summe = dateien.reduce((s, [, groesse]) => s + groesse, 0)
  let da = 0
  const alle = await Promise.all(
    dateien.map(async ([url]) => {
      const antwort = await holen(url)
      if (!antwort.ok || !antwort.body) throw new Error(`Laden fehlgeschlagen: ${antwort.status}`)
      const stuecke: Uint8Array[] = []
      const leser = antwort.body.getReader()
      for (;;) {
        const { done, value } = await leser.read()
        if (done) break
        stuecke.push(value)
        da += value.length
        onAnteil(Math.min(1, da / summe))
      }
      const ganz = new Uint8Array(stuecke.reduce((s, x) => s + x.length, 0))
      let stelle = 0
      for (const x of stuecke) {
        ganz.set(x, stelle)
        stelle += x.length
      }
      return ganz
    })
  )
  onAnteil(1)
  return alle
}
