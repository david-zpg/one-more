import { useEffect, useState } from "react"
import { auswahlText, kurzesDatum } from "./gutschrift"
import type { GutPerson } from "./gutschrift"
import { fehlerText } from "./online"

type Props = {
  laden: () => Promise<GutPerson[]>
  /** Liefert einen Fehlertext oder "". */
  onGut: (wen: string, datum: string, gut: boolean) => Promise<string>
  onZurueck: () => void
}

export function GutschriftSeite({ laden, onGut, onZurueck }: Props) {
  const [alle, setAlle] = useState<GutPerson[] | null>(null)
  const [wen, setWen] = useState("")
  const [datum, setDatum] = useState("")
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState("")
  const [fertig, setFertig] = useState("")

  const hole = () => laden().then(setAlle, (e: unknown) => setFehler(fehlerText(e)))
  useEffect(() => {
    void hole()
  }, [])

  const person = alle?.find((p) => p.name === wen)
  const tu = async (name: string, d: string, gut: boolean) => {
    setLaeuft(true)
    setFertig("")
    const f = await onGut(name, d, gut)
    setFehler(f)
    if (!f) {
      setFertig(gut ? `${kurzesDatum(d)} ist für ${name} gutgeschrieben.` : `Gutschrift für ${name} zurückgenommen.`)
      setDatum("")
      await hole()
    }
    setLaeuft(false)
  }
  const gegeben = (alle ?? []).flatMap((p) => p.gut.map((g) => ({ ...g, name: p.name })))

  return (
    <main className="seite">
      <button className="neben links" onClick={onZurueck}>
        Zurück
      </button>
      <h1>Tag gutschreiben</h1>
      <p>Für den Fall, dass die App schuld war. Der Tag gilt dann als geschafft, Liegestütze kommen keine dazu. In der Rangliste sehen es alle.</p>
      {!alle && !fehler && <p>Einen Moment …</p>}
      {alle && !alle.some((p) => p.offen.length) && <p>Im Moment gibt es nichts gutzuschreiben.</p>}
      {alle?.some((p) => p.offen.length) && (
        <form
          className="felder"
          onSubmit={(e) => {
            e.preventDefault()
            if (!laeuft) void tu(wen, datum, true)
          }}
        >
          <label>
            Wer?
            <select
              required
              value={wen}
              onChange={(e) => {
                setWen(e.target.value)
                setDatum("")
                setFertig("")
              }}
            >
              <option value="">Bitte wählen</option>
              {alle.filter((p) => p.offen.length).map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </select>
          </label>
          {person && person.offen.length > 0 && (
            <label>
              Welcher Tag?
              <select required value={datum} onChange={(e) => setDatum(e.target.value)}>
                <option value="">Bitte wählen</option>
                {person.offen.map((o) => (
                  <option key={o.datum} value={o.datum}>
                    {auswahlText(o)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button className="haupt" disabled={laeuft || !datum}>
            Tag gutschreiben
          </button>
        </form>
      )}
      {fehler && (
        <p role="alert" className="fehler">
          {fehler}
        </p>
      )}
      {fertig && (
        <p role="status" className="danke">
          {fertig}
        </p>
      )}
      {gegeben.length > 0 && (
        <section>
          <h2>Bisher gutgeschrieben</h2>
          <ul className="posten">
            {gegeben.map((g) => (
              <li key={g.name + g.datum}>
                <strong>{g.name}</strong>
                <small>
                  Tag {g.tag}, {kurzesDatum(g.datum)}
                </small>
                <button className="neben links" disabled={laeuft} onClick={() => void tu(g.name, g.datum, false)}>
                  Zurücknehmen
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
