import { useState } from "react"
import { WettbewerbNeu } from "./wettbewerb-neu"
import { ausgang, fortschritt, ordne, regelText, statusText, zustand } from "./wettbewerbe"
import type { Angaben, Wettbewerb } from "./wettbewerbe"
import type { Datum } from "./tage"

export type WettAktion =
  | { art: "erstellen"; angaben: Angaben & { id: string } }
  | { art: "mitmachen"; id: string; dabei: boolean }
  | { art: "entfernen"; id: string }

type Props = {
  liste: Wettbewerb[] | null
  fehler: boolean
  heute: Datum
  /** Liefert einen Fehlertext oder "". */
  onAktion: (a: WettAktion) => Promise<string>
}

export function Wettbewerbe({ liste, fehler, heute, onAktion }: Props) {
  const [neu, setNeu] = useState(false)
  if (neu)
    return <WettbewerbNeu heute={heute} onZurueck={() => setNeu(false)} onErstellen={(angaben) => onAktion({ art: "erstellen", angaben })} />

  const nach = (passt: (w: Wettbewerb) => boolean) => (liste ?? []).filter(passt)
  const offen = (w: Wettbewerb) => zustand(w, heute) !== "vorbei"
  const zuSpaet = (w: Wettbewerb) => w.art === "taeglich" && zustand(w, heute) === "laeuft" && heute > w.start
  const gruppen: [string, Wettbewerb[]][] = [
    ["Du bist dabei", nach((w) => w.dabei && offen(w))],
    ["Zum Mitmachen", nach((w) => !w.dabei && offen(w) && !zuSpaet(w))],
    ["Läuft ohne dich", nach((w) => !w.dabei && offen(w) && zuSpaet(w))],
    ["Beendet", nach((w) => !offen(w)).reverse()],
  ]
  return (
    <>
      <button className="haupt" onClick={() => setNeu(true)}>
        Challenge erstellen
      </button>
      {!liste && !fehler && <p>Challenges laden …</p>}
      {fehler && (
        <p role="status" className="fehler">
          {liste ? "Gerade keine Verbindung. Du siehst den letzten Stand." : "Die Challenges lassen sich gerade nicht laden. Prüfe dein Internet und öffne die App noch mal."}
        </p>
      )}
      {liste?.length === 0 && <p>Noch keine Challenge. Erstell die erste, alle in der Gruppe sehen sie dann hier.</p>}
      {gruppen.map(
        ([titel, eintraege]) =>
          eintraege.length > 0 && (
            <section key={titel} className="wett-gruppe">
              <h2>{titel}</h2>
              {eintraege.map((w) => (
                <Karte key={w.id} w={w} heute={heute} zuSpaet={zuSpaet(w)} onAktion={onAktion} />
              ))}
            </section>
          )
      )}
    </>
  )
}

type KarteProps = { w: Wettbewerb; heute: Datum; zuSpaet: boolean; onAktion: Props["onAktion"] }

function Karte({ w, heute, zuSpaet, onAktion }: KarteProps) {
  const [fehler, setFehler] = useState("")
  const [laeuft, setLaeuft] = useState(false)
  const [sicher, setSicher] = useState(false)
  const [kopiert, setKopiert] = useState(false)
  const z = zustand(w, heute)
  const f = z === "kommt" ? null : fortschritt(w, heute)
  const voll = w.max !== null && w.leute.length >= w.max
  const spitze = Math.max(1, ...w.leute.map((p) => p.wert))
  const tu = async (a: WettAktion) => {
    setLaeuft(true)
    setFehler(await onAktion(a))
    setLaeuft(false)
    setSicher(false)
  }
  const einladen = async () => {
    const text = `Mach mit bei „${w.name}“ in One More! ${regelText(w)} Du findest die Challenge in der App unter „Challenges“: ${location.origin}${import.meta.env.BASE_URL}`
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        setKopiert(true)
      }
    } catch {
      // Teilen abgebrochen
    }
  }
  return (
    <article className="wett">
      <header>
        <h3>{w.name}</h3>
        <span>{statusText(w, heute)}</span>
      </header>
      <p>{regelText(w)}</p>
      {z === "vorbei" && <p className="rekord">{ausgang(w)}</p>}
      {f && z === "laeuft" && (
        <div className="ziel">
          <p>
            <strong>{f.text}</strong>
          </p>
          <div>
            <b style={{ width: `${Math.min(1, f.ist / f.ziel) * 100}%` }} />
          </div>
        </div>
      )}
      <details className="daten">
        <summary>
          {w.leute.length === 1 ? "1 Person dabei" : `${w.leute.length} dabei`}
          {w.max === 2 && ", Duell"}
        </summary>
        <ol className="rang">
          {ordne(w).map((p) => (
            <li
              key={p.name}
              className={`${p.ich ? "ich" : ""} ${p.aus ? "aus" : ""}`}
              style={{ "--anteil": z === "kommt" ? 1 : p.wert / spitze } as React.CSSProperties}
            >
              <span>{z === "kommt" ? "" : p.platz}</span>
              <strong>
                {p.name}
                {p.aus && <small>ausgeschieden an Tag {p.aus}</small>}
                {p.wann && <small>am Ziel</small>}
              </strong>
              <strong>{z === "kommt" ? "" : w.art === "taeglich" ? `${p.wert} ${p.wert === 1 ? "Tag" : "Tage"}` : p.wert.toLocaleString("de")}</strong>
            </li>
          ))}
        </ol>
        {w.von && <p>Erstellt von {w.von}</p>}
      </details>
      {fehler && (
        <p role="alert" className="fehler">
          {fehler}
        </p>
      )}
      {!w.dabei && z !== "vorbei" && !zuSpaet && (
        <button className="haupt" disabled={laeuft || voll} onClick={() => void tu({ art: "mitmachen", id: w.id, dabei: true })}>
          {voll ? "Schon voll" : "Mitmachen"}
        </button>
      )}
      <div className="wett-knoepfe">
        {z !== "vorbei" && !zuSpaet && !voll && (
          <button className="neben" onClick={() => void einladen()}>
            {kopiert ? "Text kopiert" : "Einladen"}
          </button>
        )}
        {w.dabei && z === "kommt" && !w.meins && (
          <button className="neben" disabled={laeuft} onClick={() => void tu({ art: "mitmachen", id: w.id, dabei: false })}>
            Aussteigen
          </button>
        )}
        {w.meins && (z === "kommt" || w.leute.every((p) => p.ich)) && (
          <button className="neben" disabled={laeuft} onClick={() => (sicher ? void tu({ art: "entfernen", id: w.id }) : setSicher(true))}>
            {sicher ? "Wirklich löschen?" : "Löschen"}
          </button>
        )}
      </div>
    </article>
  )
}
