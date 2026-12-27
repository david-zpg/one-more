import { useState } from "react"
import type { Frame } from "../features/rep-counter/domain/types"
import type { Aufnahme } from "./aufnahme-daten"

const runde = (n: number) => Math.round(n * 1e4) / 1e4

/** Testwerkzeug, nur im Entwicklungsserver: schickt die Körperpunkte an den eigenen PC. */
export default function AufnahmeFormular({ frames, gezaehlt }: { frames: Frame[]; gezaehlt: number }) {
  const [echt, setEcht] = useState(String(gezaehlt))
  const [art, setArt] = useState<Aufnahme["art"]>("liegestuetz")
  const [notiz, setNotiz] = useState("")
  const [stand, setStand] = useState<"offen" | "sendet" | "gespeichert" | "fehler">("offen")

  const speichern = async (e: React.FormEvent) => {
    e.preventDefault()
    setStand("sendet")
    const aufnahme: Aufnahme = {
      echt: art === "kein-liegestuetz" ? 0 : Number(echt),
      art,
      notiz,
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
  }

  if (stand === "gespeichert") return <p role="status">Testaufnahme gespeichert. Danke!</p>
  return (
    <form className="aufnahme" onSubmit={speichern}>
      <strong>Nur für den Test</strong>
      <label>
        Was hast du gemacht?
        <select value={art} onChange={(e) => setArt(e.target.value as Aufnahme["art"])}>
          <option value="liegestuetz">Liegestütze</option>
          <option value="kein-liegestuetz">Schummelversuch, keine Liegestütze</option>
        </select>
      </label>
      {art === "liegestuetz" && (
        <label>
          Wie viele waren es wirklich?
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            required
            value={echt}
            onChange={(e) => setEcht(e.target.value)}
          />
        </label>
      )}
      <label>
        Notiz, z. B. „Hochformat“ oder „wenig Licht“
        <input value={notiz} onChange={(e) => setNotiz(e.target.value)} />
      </label>
      {stand === "fehler" && <p role="alert">Nicht gespeichert. Läuft der Laptop noch? Versuch es noch mal.</p>}
      <button disabled={stand === "sendet"}>
        {stand === "sendet" ? "Speichert …" : "Aufnahme speichern"}
      </button>
    </form>
  )
}
