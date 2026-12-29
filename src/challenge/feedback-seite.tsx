import { useEffect, useState } from "react"
import { artName, FEEDBACK_ARTEN, geraet, kopierText, MAX_TEXT, sortiert, VERSION, zeitText } from "./feedback"
import type { Eigene, FeedbackAktion, FeedbackArt, Post } from "./feedback"

/** Liefert einen Fehlertext oder "". */
export type TuFeedback = (a: FeedbackAktion) => Promise<string>

const Fehler = ({ text }: { text: string }) =>
  text ? (
    <p role="alert" className="fehler">
      {text}
    </p>
  ) : null

/** Was beim Öffnen neu war, bleibt markiert, solange die Seite offen ist. */
function useNeue(neue: string[], onAktion: TuFeedback) {
  const [gesehen, setGesehen] = useState<string[]>([])
  const offen = neue.filter((id) => !gesehen.includes(id)).join(",")
  useEffect(() => {
    if (!offen) return
    const welche = offen.split(",")
    setGesehen((g) => [...g, ...welche])
    void onAktion({ fn: "feedback_gelesen", welche })
    // onAktion entsteht bei jedem Anzeigen neu, entscheidend sind nur die Kennungen.
  }, [offen])
  return gesehen
}

export function FeedbackSeite({ meine, onAktion, onZurueck }: { meine: Eigene[]; onAktion: TuFeedback; onZurueck: () => void }) {
  const [art, setArt] = useState<FeedbackArt>("problem")
  const [text, setText] = useState("")
  // Bleibt bei einem neuen Versuch gleich, damit nichts doppelt ankommt.
  const [id, setId] = useState(() => crypto.randomUUID())
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState("")
  const [danke, setDanke] = useState(false)
  const neue = useNeue(meine.filter((m) => m.neu).map((m) => m.id), onAktion)

  return (
    <main className="seite">
      <button className="neben links" onClick={onZurueck}>
        Zurück
      </button>
      <h1>Feedback geben</h1>
      <p>Etwas klappt nicht oder du hast eine Idee? Schreib es hier auf.</p>
      <form
        className="felder"
        onSubmit={async (e) => {
          e.preventDefault()
          if (laeuft) return
          setLaeuft(true)
          setDanke(false)
          const f = await onAktion({ fn: "feedback_senden", neu: { id, art, inhalt: text, geraet: await geraet(), version: VERSION } })
          setLaeuft(false)
          setFehler(f)
          if (f) return
          setText("")
          setId(crypto.randomUUID())
          setDanke(true)
        }}
      >
        <div className="umschalter">
          {FEEDBACK_ARTEN.map(([a, name]) => (
            <button key={a} type="button" aria-pressed={a === art} onClick={() => setArt(a)}>
              {name}
            </button>
          ))}
        </div>
        <label>
          {art === "problem" ? "Was ist passiert?" : art === "idee" ? "Was wünschst du dir?" : "Was möchtest du sagen?"}
          <textarea
            required
            rows={5}
            maxLength={MAX_TEXT}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setDanke(false)
            }}
          />
        </label>
        <Fehler text={fehler} />
        {danke && (
          <p role="status" className="danke">
            Danke, ist angekommen!
          </p>
        )}
        <button className="haupt" disabled={laeuft || !text.trim()}>
          {laeuft ? "Einen Moment …" : "Abschicken"}
        </button>
      </form>
      <p className="leise">
        Mitgeschickt werden dein Benutzername, dein Handytyp mit Browser und die App-Version. Lesen kann es nur, wer sich um die App kümmert.
      </p>
      {meine.length > 0 && (
        <section className="feedback">
          <h2>Bisher von dir</h2>
          <ul className="posten">
            {meine.map((m) => (
              <li key={m.id} className={neue.includes(m.id) ? "neu" : undefined}>
                <small>
                  {artName(m.art)}, {zeitText(m.am)}
                  {m.erledigt && ", erledigt"}
                </small>
                <p>{m.inhalt}</p>
                {m.antwort && (
                  <p className="antwort">
                    <strong>Antwort:</strong> {m.antwort}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

export function Postfach({ alle, onAktion, onZurueck }: { alle: Post[]; onAktion: TuFeedback; onZurueck: () => void }) {
  const [erledigt, setErledigt] = useState(false)
  const neue = useNeue(alle.filter((p) => !p.gelesen).map((p) => p.id), onAktion)
  const liste = sortiert(alle, erledigt)
  return (
    <main className="seite">
      <button className="neben links" onClick={onZurueck}>
        Zurück
      </button>
      <h1>Postfach</h1>
      <div className="umschalter">
        {[false, true].map((e) => (
          <button key={String(e)} aria-pressed={e === erledigt} onClick={() => setErledigt(e)}>
            {e ? "Erledigt" : "Offen"} ({alle.filter((p) => p.erledigt === e).length})
          </button>
        ))}
      </div>
      {liste.length === 0 && <p>{erledigt ? "Noch nichts erledigt." : "Nichts offen."}</p>}
      <ul className="posten">
        {liste.map((p) => (
          <Eintrag key={p.id} p={p} neu={neue.includes(p.id)} onAktion={onAktion} />
        ))}
      </ul>
    </main>
  )
}

function Eintrag({ p, neu, onAktion }: { p: Post; neu: boolean; onAktion: TuFeedback }) {
  const [antworten, setAntworten] = useState(false)
  const [text, setText] = useState("")
  const [kopiert, setKopiert] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState("")
  const tu = async (was: "antwort" | "erledigt" | "offen", wert = "") => {
    setLaeuft(true)
    const f = await onAktion({ fn: "feedback_bearbeiten", welche: p.id, was, wert })
    setFehler(f)
    setLaeuft(false)
    return !f
  }
  return (
    <li className={neu ? "neu" : undefined}>
      <strong>{p.von}</strong>
      <small>
        {artName(p.art)}, {zeitText(p.am)}
      </small>
      <p>{p.inhalt}</p>
      <small>
        {p.geraet}, Version {p.version}
      </small>
      {p.antwort && !antworten && (
        <p className="antwort">
          <strong>Deine Antwort:</strong> {p.antwort}
        </p>
      )}
      <Fehler text={fehler} />
      {antworten ? (
        <form
          className="felder"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await tu("antwort", text)) setAntworten(false)
          }}
        >
          <label>
            Antwort an {p.von}
            <textarea autoFocus required rows={3} maxLength={MAX_TEXT} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <button className="haupt" disabled={laeuft || !text.trim()}>
            Antwort senden
          </button>
          <button type="button" className="neben" onClick={() => setAntworten(false)}>
            Abbrechen
          </button>
        </form>
      ) : (
        <div className="wett-knoepfe">
          <button
            className="neben"
            onClick={() => {
              setText(p.antwort ?? "")
              setAntworten(true)
            }}
          >
            {p.antwort ? "Antwort ändern" : "Antworten"}
          </button>
          <button
            className="neben"
            onClick={() =>
              navigator.clipboard?.writeText(kopierText(p)).then(
                () => setKopiert(true),
                () => setFehler("Kopieren geht hier nicht. Markiere den Text von Hand.")
              )
            }
          >
            {kopiert ? "Kopiert" : "Kopieren"}
          </button>
          <button className="neben" disabled={laeuft} onClick={() => void tu(p.erledigt ? "offen" : "erledigt")}>
            {p.erledigt ? "Wieder öffnen" : "Erledigt"}
          </button>
        </div>
      )}
    </li>
  )
}
