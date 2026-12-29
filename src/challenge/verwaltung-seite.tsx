import { useEffect, useState } from "react"
import { fehlerText } from "./online"

export type Benutzer = { name: string; ich: boolean; seit: string; gesamt: number }
export type VerwaltungStand = { offen: boolean; leute: Benutzer[] }
export type VerwaltungAktion =
  | { fn: "anmeldung_schalten"; offen: boolean }
  | { fn: "benutzer_verwalten"; wen: string; was: "entfernen" | "umbenennen" | "passwort"; wert: string }

type Props = {
  laden: () => Promise<VerwaltungStand>
  /** Wirft bei einem Fehler. Liefert nur beim Zurücksetzen etwas: das neue Passwort. */
  onAktion: (a: VerwaltungAktion) => Promise<string | null>
  onZurueck: () => void
}

/** Sieht nur, wer sich um die App kümmert. Die Datenbank prüft das noch einmal. */
export function VerwaltungSeite({ laden, onAktion, onZurueck }: Props) {
  const [stand, setStand] = useState<VerwaltungStand | null>(null)
  const [offen, setOffen] = useState<string | null>(null)
  const [frage, setFrage] = useState<"entfernen" | "umbenennen" | "passwort" | null>(null)
  const [name, setName] = useState("")
  const [neues, setNeues] = useState<{ name: string; passwort: string } | null>(null)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState("")

  const hole = () => laden().then(setStand, (e: unknown) => setFehler(fehlerText(e)))
  useEffect(() => {
    void hole()
  }, [])

  const tu = async (a: VerwaltungAktion) => {
    if (laeuft) return
    setLaeuft(true)
    setFehler("")
    setNeues(null)
    try {
      const passwort = await onAktion(a)
      if (passwort && "wen" in a) setNeues({ name: a.wen, passwort })
      setFrage(null)
      setOffen(null)
      await hole()
    } catch (e) {
      setFehler(fehlerText(e))
    }
    setLaeuft(false)
  }

  return (
    <main className="seite">
      <button className="neben links" onClick={onZurueck}>
        Zurück
      </button>
      <h1>Verwaltung</h1>
      {fehler && (
        <p role="alert" className="fehler">
          {fehler}
        </p>
      )}
      {!stand && !fehler && <p>Einen Moment …</p>}
      {stand && (
        <>
          <section>
            <h2>Neue Anmeldungen</h2>
            <div className="umschalter">
              {[true, false].map((an) => (
                <button key={String(an)} aria-pressed={stand.offen === an} disabled={laeuft} onClick={() => void tu({ fn: "anmeldung_schalten", offen: an })}>
                  {an ? "Offen" : "Geschlossen"}
                </button>
              ))}
            </div>
            <p className="leise">{stand.offen ? "Jeder mit der Adresse kann mitmachen." : "Wer schon dabei ist, kommt weiter rein. Neue Konten gehen gerade nicht."}</p>
          </section>
          {neues && (
            <div className="frage" role="status">
              <p>Neues Passwort für {neues.name}. Es steht nur jetzt hier, gib es gleich weiter:</p>
              <output className="code">{neues.passwort}</output>
            </div>
          )}
          <section>
            <h2>{stand.leute.length === 1 ? "1 Konto" : `${stand.leute.length} Konten`}</h2>
            <ul className="posten">
              {stand.leute.map((p) => (
                <li key={p.name}>
                  <strong>
                    {p.name}
                    {p.ich && " (du)"}
                  </strong>
                  <small>
                    dabei seit {new Date(p.seit).toLocaleDateString("de-DE")}, {p.gesamt.toLocaleString("de-DE")} Liegestütze
                  </small>
                  {!p.ich && offen !== p.name && (
                    <button
                      className="neben links"
                      aria-label={`${p.name} bearbeiten`}
                      onClick={() => {
                        setOffen(p.name)
                        setFrage(null)
                        setName(p.name)
                      }}
                    >
                      Bearbeiten
                    </button>
                  )}
                  {offen === p.name && !frage && (
                    <div className="wett-knoepfe">
                      <button className="neben" onClick={() => setFrage("umbenennen")}>
                        Umbenennen
                      </button>
                      <button className="neben" onClick={() => setFrage("passwort")}>
                        Neues Passwort
                      </button>
                      <button className="neben" onClick={() => setFrage("entfernen")}>
                        Entfernen
                      </button>
                      <button className="neben" onClick={() => setOffen(null)}>
                        Schließen
                      </button>
                    </div>
                  )}
                  {offen === p.name && frage && (
                    <form
                      className="felder"
                      onSubmit={(e) => {
                        e.preventDefault()
                        void tu({ fn: "benutzer_verwalten", wen: p.name, was: frage, wert: frage === "umbenennen" ? name : "" })
                      }}
                    >
                      {frage === "umbenennen" ? (
                        <label>
                          Neuer Benutzername
                          <input required minLength={2} maxLength={20} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
                        </label>
                      ) : (
                        <p>
                          {frage === "entfernen"
                            ? "Konto mit allen Liegestützen endgültig löschen? Das lässt sich nicht rückgängig machen."
                            : "Das bisherige Passwort gilt dann nicht mehr. Mach das nur, wenn dich die Person selbst darum gebeten hat."}
                        </p>
                      )}
                      <button className={frage === "entfernen" ? "gefahr" : "haupt"} disabled={laeuft}>
                        {frage === "entfernen" ? "Endgültig löschen" : frage === "passwort" ? "Neues Passwort erstellen" : "Speichern"}
                      </button>
                      <button type="button" className="neben" disabled={laeuft} onClick={() => setFrage(null)}>
                        Abbrechen
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  )
}
