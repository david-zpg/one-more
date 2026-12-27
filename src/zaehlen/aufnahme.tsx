import { useCallback, useEffect, useRef, useState } from "react"
import type { Frame } from "../features/rep-counter/domain/types"
import type { Aufnahme } from "./aufnahme-daten"

const runde = (n: number) => Math.round((n ?? 0) * 1e4) / 1e4

/** Testwerkzeug, nur im Entwicklungsserver: schickt die Körperpunkte jedes Satzes an den eigenen PC. */
export default function AufnahmeSenden({ frames, gezaehlt }: { frames: Frame[]; gezaehlt: number }) {
  const [stand, setStand] = useState<"sendet" | "gespeichert" | "fehler">("sendet")
  const gestartet = useRef(false)

  const senden = useCallback(async () => {
    setStand("sendet")
    const aufnahme: Aufnahme = {
      echt: null,
      art: "liegestuetz",
      notiz: `am Handy gezählt: ${gezaehlt}`,
      frames: frames.map(({ t, landmarks }) => ({
        t: Math.round(t),
        landmarks: landmarks.map((l) => ({
          x: runde(l.x),
          y: runde(l.y),
          z: runde(l.z),
          visibility: runde(l.visibility),
        })),
      })),
    }
    try {
      const antwort = await fetch(`${import.meta.env.BASE_URL}__aufnahme`, {
        method: "POST",
        body: JSON.stringify(aufnahme),
      })
      setStand(antwort.ok ? "gespeichert" : "fehler")
    } catch {
      setStand("fehler")
    }
  }, [frames, gezaehlt])

  useEffect(() => {
    if (gestartet.current) return
    gestartet.current = true
    void senden()
  }, [senden])

  return (
    <div className="aufnahme" role="status">
      {stand === "sendet" && "Test: Satz wird gespeichert …"}
      {stand === "gespeichert" && "Test: Satz gespeichert ✓"}
      {stand === "fehler" && (
        <>
          Test: Nicht gespeichert. Ist der Laptop noch an?
          <button onClick={() => void senden()}>Noch mal senden</button>
        </>
      )}
    </div>
  )
}
