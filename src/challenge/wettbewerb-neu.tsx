import { useState } from "react"
import { ARTEN, fruehestens, plusTage, regelText, VORLAGEN } from "./wettbewerbe"
import type { Angaben, WettArt } from "./wettbewerbe"
import type { Datum } from "./tage"

type Props = {
  heute: Datum
  onZurueck: () => void
  onErstellen: (a: Angaben & { id: string }) => Promise<string>
}

/** Zahlenfelder bleiben Text, damit man sie beim Tippen auch leeren kann. */
type Formular = { name: string; art: WettArt; ziel: string; plus: string; start: Datum; tage: string; duell: boolean }
const alsFormular = (a: Angaben): Formular => ({
  name: a.name, art: a.art, ziel: String(a.ziel), plus: String(a.plus), start: a.start, tage: String(a.tage), duell: a.max === 2,
})

export function WettbewerbNeu({ heute, onZurueck, onErstellen }: Props) {
  const [id] = useState(() => crypto.randomUUID())
  const [f, setF] = useState<Formular>(() => ({ ...alsFormular(VORLAGEN[0].angaben(heute)), name: "" }))
  const [fehler, setFehler] = useState("")
  const [laeuft, setLaeuft] = useState(false)
  const setze = (teil: Partial<Formular>) => setF((alt) => ({ ...alt, ...teil }))

  const ganz = (t: string, von: number, bis: number) => {
    const n = Number(t)
    return Number.isInteger(n) && n >= von && n <= bis ? n : null
  }
  const ziel = f.art === "meiste" ? 1 : ganz(f.ziel, 1, f.art === "taeglich" ? 1000 : 1_000_000)
  const plus = f.art === "taeglich" ? ganz(f.plus || "0", 0, 100) : 0
  const tage = ganz(f.tage, 1, 366)
  const startOk = f.start >= fruehestens(heute)
  const gueltig = ziel !== null && plus !== null && tage !== null && startOk
  const nameOk = f.name.trim().length >= 2

  return (
    <form
      className="felder"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!gueltig || !nameOk) return
        setLaeuft(true)
        const text = await onErstellen({ id, name: f.name.trim(), art: f.art, ziel, plus, start: f.start, tage, max: f.duell ? 2 : null })
        setLaeuft(false)
        setFehler(text)
        if (!text) onZurueck()
      }}
    >
      <h2>Neue Challenge</h2>
      <div className="vorlagen" role="group" aria-label="Vorlagen">
        {VORLAGEN.map((v) => (
          <button key={v.name} type="button" onClick={() => setF(alsFormular(v.angaben(heute)))}>
            {v.name}
          </button>
        ))}
      </div>
      <label>
        Name
        <input value={f.name} maxLength={30} onChange={(e) => setze({ name: e.target.value })} />
      </label>
      <label>
        Worum geht es?
        <select value={f.art} onChange={(e) => setze({ art: e.target.value as WettArt })}>
          {ARTEN.map(([art, text]) => (
            <option key={art} value={art}>
              {text}
            </option>
          ))}
        </select>
      </label>
      {f.art !== "meiste" && (
        <label>
          {f.art === "taeglich" ? "Liegestütze am ersten Tag" : "Liegestütze insgesamt"}
          <input inputMode="numeric" value={f.ziel} onChange={(e) => setze({ ziel: e.target.value })} />
        </label>
      )}
      {f.art === "taeglich" && (
        <label>
          Jeden Tag wie viele mehr?
          <input inputMode="numeric" value={f.plus} onChange={(e) => setze({ plus: e.target.value })} />
        </label>
      )}
      <label>
        Erster Tag
        <input type="date" value={f.start} min={fruehestens(heute)} onChange={(e) => setze({ start: e.target.value })} />
      </label>
      <label>
        Wie viele Tage?
        <input inputMode="numeric" value={f.tage} onChange={(e) => setze({ tage: e.target.value })} />
      </label>
      <label className="haken">
        <input type="checkbox" checked={f.duell} onChange={(e) => setze({ duell: e.target.checked })} />
        Duell, nur zu zweit
      </label>
      <p className="frage">
        {gueltig
          ? regelText({ art: f.art, ziel, plus, start: f.start, ende: plusTage(f.start, tage - 1) })
          : !startOk
            ? "Der erste Tag darf nicht in der Vergangenheit liegen und frühestens der 1. Januar 2027 sein."
            : "Trag bei Anzahl und Tagen ganze Zahlen ein, höchstens 366 Tage."}
      </p>
      <p className="leise">Alle, die die App nutzen, können mitmachen. Die Regeln lassen sich danach nicht mehr ändern.</p>
      {fehler && (
        <p role="alert" className="fehler">
          {fehler}
        </p>
      )}
      <button className="haupt" disabled={!gueltig || !nameOk || laeuft}>
        Erstellen
      </button>
      <button type="button" className="neben" onClick={onZurueck}>
        Abbrechen
      </button>
    </form>
  )
}
