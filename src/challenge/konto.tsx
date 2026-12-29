import { useState } from "react"
import { Kopf } from "./logo"
import { fehlerText, istWeg, neuerCode, rufe } from "./online"
import type { Konto } from "./online"

export function Datenschutz() {
  return (
    <details className="daten">
      <summary>Was wird gespeichert?</summary>
      <p>
        Online gespeichert werden dein Spitzname, dein Starttag, deine Liegestütze je Satz mit
        Uhrzeit und Dauer, frühere Versuche, deine Rekorde, deine Challenges und wen du heute anfeuerst. Dazu kommt, in welchen Gruppen du bist und was du unter „Feedback geben“ schreibst, mit Handytyp, Browser und App-Version. Alle, die mitmachen, sehen deinen Spitznamen, deine Serie,
        deine Zahlen für Tag, Woche, Monat und gesamt, deinen besten Satz, deine Ergebnisse in den Challenges und ob du heute schon fertig oder ausgeschieden bist und ob dir ein Tag gutgeschrieben wurde. Eine Gruppe und ihre Mitglieder sieht nur, wer selbst drin ist oder die Einladung hat. Deinen
        Zuruf sieht nur, wer ihn bekommt. Dein Feedback liest nur, wer sich um die App kümmert. Das Kamerabild bleibt immer auf deinem Handy.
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
  vorStart: boolean
  onKonto: (konto: Konto, neu: boolean) => void
  onSpaeter: () => void
}

export function Anmelden({ gruppe, vorStart, onKonto, onSpaeter }: AnmeldenProps) {
  const [mitCode, setMitCode] = useState(false)
  const [name, setName] = useState("")
  const [gruppencode, setGruppencode] = useState(gruppe)
  const [code, setCode] = useState("")
  // Bleibt bei einem neuen Versuch gleich: Kam nur die Antwort nicht an, ist das Konto schon da.
  const [eigener] = useState(neuerCode)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState("")

  const los = async (e: React.FormEvent) => {
    e.preventDefault()
    if (laeuft) return
    setLaeuft(true)
    setFehler("")
    try {
      if (mitCode) {
        const c = code.trim()
        const { name: echt } = await rufe<{ name: string }>("abgleich", { code: c, neu: {} })
        onKonto({ name: echt, code: c }, false)
      } else {
        await rufe("beitreten", { gruppe: gruppencode, spitzname: name, code: eigener })
        onKonto({ name: name.trim().replace(/ +/g, " "), code: eigener }, true)
      }
    } catch (f) {
      setFehler(fehlerText(f))
      setLaeuft(false)
    }
  }

  return (
    <main className="blatt">
      <Kopf />
      <h1>{mitCode ? "Mach da weiter, wo du warst" : "Jeden Tag ein Liegestütz mehr"}</h1>
      <p>
        {mitCode
          ? "Gib den Code ein, den du beim Anmelden bekommen hast."
          : `Tag 1 ist einer, Tag 365 sind 365. ${vorStart ? "Los geht es am 1. Januar." : "Dein Tag 1 beginnt mit deinem ersten Liegestütz."} Unter welchem Namen machst du mit?`}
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
      <Kopf />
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

type KontoProps = { konto: Konto; online: "offen" | "ok" | "fehler" | "weg"; onWeg: () => void }

export function KontoBereich({ konto, online, onWeg }: KontoProps) {
  const [zeigen, setZeigen] = useState(false)
  const [frage, setFrage] = useState<"abmelden" | "loeschen" | null>(null)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState("")

  const loeschen = async () => {
    setLaeuft(true)
    setFehler("")
    try {
      await rufe("loeschen", { code: konto.code })
      onWeg()
    } catch (e) {
      // Schon auf einem anderen Handy gelöscht: Dann ist hier nur noch aufzuräumen.
      if (istWeg(e)) return onWeg()
      setFehler(fehlerText(e))
      setLaeuft(false)
    }
  }

  if (online === "weg")
    return (
      <section className="konto">
        <h2>Dieses Konto gibt es nicht mehr</h2>
        <p>{konto.name} wurde gelöscht, vielleicht auf einem anderen Handy.</p>
        <button className="haupt" onClick={onWeg}>
          Von diesem Handy entfernen
        </button>
      </section>
    )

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
          <p>
            {frage === "loeschen"
              ? "Konto und alle Liegestütze endgültig löschen? Das lässt sich nicht rückgängig machen."
              : online === "ok"
                ? "Hast du deinen Code gespeichert? Ohne ihn kommst du nicht wieder in dein Konto."
                : "Dein Stand ist noch nicht online gespeichert. Wenn du dich jetzt abmeldest, geht das Letzte verloren."}
          </p>
          <button
            className="gefahr"
            disabled={laeuft}
            onClick={frage === "loeschen" ? loeschen : onWeg}
          >
            {frage === "loeschen" ? "Endgültig löschen" : "Abmelden"}
          </button>
          <button className="neben" disabled={laeuft} onClick={() => setFrage(null)}>
            Abbrechen
          </button>
        </div>
      ) : (
        <>
          <button className="neben" onClick={() => setFrage("abmelden")}>
            Auf diesem Handy abmelden
          </button>
          <button className="neben" onClick={() => setFrage("loeschen")}>
            Konto löschen
          </button>
        </>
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
