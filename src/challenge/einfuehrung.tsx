import { useState } from "react"
import { Position } from "../zaehlen/zaehl-seite"

/** Stufen wie auf der Startseite; „fehlt“ ist der verpasste Tag, danach geht es von vorn los. */
function Stufen({ fehlt }: { fehlt?: number }) {
  return (
    <svg viewBox="0 0 320 170" className="skizze" aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => {
        const danach = fehlt !== undefined && i > fehlt
        const n = danach ? i - fehlt : i + 1
        const h = 22 + (n - 1) * 20
        return (
          <g key={i} transform={`translate(${8 + i * 40} 160) skewX(-9)`}>
            <rect className={i === fehlt ? "luecke" : "stufe"} y={-h} width="34" height={h} />
            <text className={i === fehlt ? undefined : "auf"} x="17" y="-6" textAnchor="middle">
              {n}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

const SEITEN = [
  {
    titel: "Jeden Tag einer mehr",
    bild: <Stufen />,
    text: "Am ersten Tag machst du einen Liegestütz, am zweiten zwei und am 365. Tag 365. Du kannst sie über den Tag auf mehrere Sätze verteilen.",
  },
  {
    titel: "Die Kamera zählt mit",
    bild: <Position />,
    text: "Lehn dein Handy hochkant an, etwa 2 m schräg vor dir. Dein ganzer Körper muss im Bild sein, auch die Beine. Das Kamerabild bleibt auf deinem Handy.",
  },
  {
    titel: "Kein Tag darf fehlen",
    bild: <Stufen fehlt={3} />,
    text: "Wer bis Mitternacht nicht alle schafft, scheidet aus und fängt wieder bei 1 an. Nachholen geht nicht. War die App schuld, melde es unter „Feedback geben“.",
  },
]

export function Einfuehrung({ onFertig }: { onFertig: () => void }) {
  const [nr, setNr] = useState(0)
  const { titel, bild, text } = SEITEN[nr]
  const letzte = nr === SEITEN.length - 1
  return (
    <main className="blatt einfuehrung">
      <p className="leise">
        {nr + 1} von {SEITEN.length}
      </p>
      <h1 aria-live="polite">{titel}</h1>
      {bild}
      <p>{text}</p>
      <div className="unten">
        <button className="haupt" onClick={() => (letzte ? onFertig() : setNr(nr + 1))}>
          {letzte ? "Los geht’s" : "Weiter"}
        </button>
        {/* Der Platz bleibt auf der letzten Seite frei, damit der Knopf nicht springt. */}
        <button className="neben" style={{ visibility: letzte ? "hidden" : undefined }} onClick={onFertig}>
          Überspringen
        </button>
      </div>
    </main>
  )
}
