import { useState } from "react"
import { dateiname, googleLink, ZEITEN } from "./erinnerung"

export function ErinnerungWahl() {
  const [zeit, setZeit] = useState("18:00")
  return (
    <section className="erinnerung">
      <h2>Tägliche Erinnerung</h2>
      <p className="leise">Legt einen täglichen Termin in deinem Kalender an, vom 1. Januar bis zum 31. Dezember.</p>
      <label>
        Uhrzeit
        <select value={zeit} onChange={(e) => setZeit(e.target.value)}>
          {ZEITEN.map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
      </label>
      {/* Feste Dateien statt im Browser erzeugter: Nur die öffnet Safari direkt im Kalender. */}
      <a href={import.meta.env.BASE_URL + dateiname(zeit)}>iPhone-Kalender</a>
      <a href={googleLink(zeit)} target="_blank" rel="noreferrer">
        Google Kalender
      </a>
      <p className="leise">Zum Ändern oder Abschalten löschst du den Termin im Kalender.</p>
    </section>
  )
}
