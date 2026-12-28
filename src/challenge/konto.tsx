import { useState } from "react"
import { fehlerText, rufe } from "./online"
import type { Konto } from "./online"

export function Datenschutz() {
  return (
    <details className="daten">
      <summary>Was wird gespeichert?</summary>
      <p>
        Online gespeichert werden dein Spitzname, dein Starttag und deine Liegestütze pro Tag. Alle
        in der Gruppe sehen deinen Spitznamen, deine Serie, deine Gesamtzahl und ob du heute schon
        fertig bist. Das Kamerabild bleibt immer auf deinem Handy.
      </p>
      <p>
        Der Online-Speicher läuft bei Supabase, die Seite liegt bei GitHub. Beide sehen beim Aufrufen
        technisch bedingt deine IP-Adresse. Unter „Mein Jahr“ kannst du dein Konto mit allen Daten
        jederzeit löschen.
      </p>
    </details>
  )
}

type AnmeldenProps = {
  gruppe: string
  onKonto: (konto: Konto, neu: boolean) => void
  onSpaeter: () => void
}

export function Anmelden({ gruppe, onKonto, onSpaeter }: AnmeldenProps) {
  const [mitCode, setMitCode] = useState(false)
  const [name, setName] = useState("")
  const [gruppencode, setGruppencode] = useState(gruppe)
  const [code, setCode] = useState("")
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState("")

  const los = async (e: React.FormEvent) => {
    e.preventDefault()
    if (laeuft) return
    setLaeuft(true)
    setFehler("")
    try {
      const c = mitCode
        ? code.trim()
        : await rufe<string>("beitreten", { gruppe: gruppencode, spitzname: name })
      const { name: echt } = await rufe<{ name: string }>("abgleich", { code: c, neu: {} })
      onKonto({ name: echt, code: c }, !mitCode)
    } catch (f) {
      setFehler(fehlerText(f))
      setLaeuft(false)
    }
  }

  return (
    <main className="blatt">
      <h1>{mitCode ? "Mach da weiter, wo du warst" : "Jeden Tag ein Liegestütz mehr"}</h1>
      <p>
        {mitCode
          ? "Gib den Code ein, den du beim Anmelden bekommen hast."
          : "Tag 1 ist einer, Tag 365 sind 365. Los geht es am 1. Januar. Unter welchem Namen machst du mit?"}
      </p>
      <form className="felder" onSubmit={los}>
        {mitCode ? (
          <label key="code">
            Dein Code
            <input required autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
          </label>
        ) : (
          <>
            <label key="name">
              Spitzname
              <input required minLength={2} maxLength={20} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            {!gruppe && (
              <label key="gruppe">
                Gruppencode aus der Einladung
                <input required autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" value={gruppencode} onChange={(e) => setGruppencode(e.target.value)} />
              </label>
            )}
          </>
        )}
        {fehler && (
          <p role="alert" className="fehler">
            {fehler}
          </p>
        )}
        <button className="haupt" disabled={laeuft}>
          {laeuft ? "Einen Moment …" : mitCode ? "Weitermachen" : "Mitmachen"}
        </button>
      </form>
      {!mitCode && <p className="leise">Mitmachen ab 18. Nimm nicht deinen vollen Namen.</p>}
      <Datenschutz />
      <div className="unten">
        <button
          className="neben"
          onClick={() => {
            setMitCode(!mitCode)
            setFehler("")
          }}
        >
          {mitCode ? "Neu anmelden" : "Ich habe schon einen Code"}
        </button>
        <button className="neben" onClick={onSpaeter}>
          Erst mal nur ausprobieren
        </button>
      </div>
    </main>
  )
}

function Code({ code }: { code: string }) {
  const [kopiert, setKopiert] = useState(false)
  return (
    <>
      <output className="code">{code}</output>
      <button
        className="neben"
        onClick={() =>
          navigator.clipboard?.writeText(code).then(
            () => setKopiert(true),
            () => {}
          )
        }
      >
        {kopiert ? "Kopiert" : "Code kopieren"}
      </button>
    </>
  )
}

export function NeuerCode({ konto, onWeiter }: { konto: Konto; onWeiter: () => void }) {
  return (
    <main className="blatt">
      <h1>Du bist dabei, {konto.name}</h1>
      <p>
        Das ist dein persönlicher Code. Speichere ihn, zum Beispiel als Bildschirmfoto. Nur damit
        kannst du auf einem anderen Handy weitermachen.
      </p>
      <Code code={konto.code} />
      <p className="leise">Zeig ihn niemandem. Wer ihn hat, kann dein Konto benutzen.</p>
      <div className="unten">
        <button className="haupt" onClick={onWeiter}>
          Code ist gespeichert
        </button>
      </div>
    </main>
  )
}

export function KontoBereich({ konto, onWeg }: { konto: Konto; onWeg: () => void }) {
  const [zeigen, setZeigen] = useState(false)
  const [frage, setFrage] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState("")

  const loeschen = async () => {
    setLaeuft(true)
    setFehler("")
    try {
      await rufe("loeschen", { code: konto.code })
      onWeg()
    } catch (e) {
      setFehler(fehlerText(e))
      setLaeuft(false)
    }
  }

  return (
    <section className="konto">
      <h2>Angemeldet als {konto.name}</h2>
      {zeigen ? (
        <Code code={konto.code} />
      ) : (
        <button className="neben" onClick={() => setZeigen(true)}>
          Meinen Code anzeigen
        </button>
      )}
      {frage ? (
        <div className="frage">
          <p>Konto und alle Liegestütze endgültig löschen? Das lässt sich nicht rückgängig machen.</p>
          <button className="gefahr" disabled={laeuft} onClick={loeschen}>
            Endgültig löschen
          </button>
          <button className="neben" disabled={laeuft} onClick={() => setFrage(false)}>
            Abbrechen
          </button>
        </div>
      ) : (
        <button className="neben" onClick={() => setFrage(true)}>
          Konto löschen
        </button>
      )}
      {fehler && (
        <p role="alert" className="fehler">
          {fehler}
        </p>
      )}
      <Datenschutz />
    </section>
  )
}
