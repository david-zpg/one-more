import { useState } from "react"
import { Kopf } from "../challenge/logo"
import { fremderBrowser, startbildschirmSchritte, ZAEHL_TIPPS } from "./hilfe"

export const ZaehlTipps = () => (
  <ul className="schritte">
    {ZAEHL_TIPPS.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
)

export function Startbildschirm() {
  const schritte = startbildschirmSchritte(navigator.userAgent)
  if (!schritte.length) return null
  return (
    <details className="daten">
      <summary>One More auf den Startbildschirm legen</summary>
      <ol className="schritte">
        {schritte.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </details>
  )
}

/** Steht vor allem anderen, denn das Konto soll im richtigen Browser entstehen. */
export function BrowserWechsel({ browser, onWeiter }: { browser: NonNullable<ReturnType<typeof fremderBrowser>>; onWeiter: () => void }) {
  const [kopiert, setKopiert] = useState(false)
  return (
    <main className="blatt">
      <Kopf />
      <h1>Öffne One More in {browser}</h1>
      <p>Du bist gerade im Browser einer anderen App. Dort startet die Kamera oft nicht, und ohne Kamera zählt One More nichts.</p>
      <ol className="schritte">
        <li>Kopier den Link.</li>
        <li>Öffne {browser} und füg ihn oben in die Adressleiste ein.</li>
      </ol>
      <div className="unten">
        <button
          className="haupt"
          onClick={() =>
            navigator.clipboard?.writeText(location.href).then(
              () => setKopiert(true),
              () => {}
            )
          }
        >
          {kopiert ? "Link kopiert" : "Link kopieren"}
        </button>
        <button className="neben" onClick={onWeiter}>
          Trotzdem hier weitermachen
        </button>
      </div>
    </main>
  )
}
