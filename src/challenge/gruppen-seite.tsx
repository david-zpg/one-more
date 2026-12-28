import { useState } from "react"
import { einladungAus, einladungsLink, standHeute } from "./gruppen"
import type { EinladungInfo, MeineGruppe, Mitglied } from "./gruppen"
import type { Zeile } from "./online"
import { QrCode } from "./qr"
import { ERSTER_TAG } from "./tage"
import type { Datum } from "./tage"

export type GruppenAktion =
  | { fn: "gruppe_erstellen"; id: string; name: string }
  | { fn: "gruppe_beitreten"; einladung: string }
  | { fn: "gruppe_verlassen"; welche: string }
  | { fn: "gruppe_verwalten"; welche: string; was: "name" | "einladung" | "raus" | "leitung" | "loeschen"; wert: string }
/** Liefert einen Fehlertext oder "". */
export type TuGruppe = (a: GruppenAktion) => Promise<string>

function useAktion(onAktion: TuGruppe) {
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState("")
  const tu = async (a: GruppenAktion) => {
    setLaeuft(true)
    const text = await onAktion(a)
    setFehler(text)
    setLaeuft(false)
    return !text
  }
  return { laeuft, fehler, tu }
}

const Fehler = ({ text }: { text: string }) =>
  text ? (
    <p role="alert" className="fehler">
      {text}
    </p>
  ) : null

const leuteText = (n: number) => (n === 1 ? "1 Person" : `${n} Leute`)
const tagText = (d: Datum) => `${Number(d.slice(8))}.${Number(d.slice(5, 7))}.`

/** Neue Gruppe erstellen oder mit einem Code beitreten. */
export function GruppeNeu({ onAktion, onZurueck, onDrin }: { onAktion: TuGruppe; onZurueck: () => void; onDrin: (id: string | null) => void }) {
  const [id] = useState(() => crypto.randomUUID())
  const [name, setName] = useState("")
  const [text, setText] = useState("")
  const neu = useAktion(onAktion)
  const bei = useAktion(onAktion)
  return (
    <main className="seite">
      <h1>Eigene Gruppe</h1>
      <p>Mit Freunden, Kollegen oder der Familie. Ihr habt dann eine eigene Rangliste, der große Wettbewerb läuft für alle weiter.</p>
      <form
        className="felder"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await neu.tu({ fn: "gruppe_erstellen", id, name })) onDrin(id)
        }}
      >
        <label>
          Name der Gruppe
          <input required minLength={2} maxLength={30} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <Fehler text={neu.fehler} />
        <button className="haupt" disabled={neu.laeuft}>
          Gruppe erstellen
        </button>
      </form>
      <form
        className="felder beitritt"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await bei.tu({ fn: "gruppe_beitreten", einladung: einladungAus(text) })) onDrin(null)
        }}
      >
        <h2>Du hast eine Einladung?</h2>
        <label>
          Link oder Code
          <input required autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <Fehler text={bei.fehler} />
        <button className="haupt" disabled={bei.laeuft}>
          Beitreten
        </button>
      </form>
      <button className="neben links" onClick={onZurueck}>
        Zurück
      </button>
    </main>
  )
}

/** Fragt nach dem Öffnen eines Einladungslinks, statt ungefragt beizutreten. */
export function EinladungFrage({ info, einladung, onAktion, onFertig }: { info: EinladungInfo; einladung: string; onAktion: TuGruppe; onFertig: (beigetreten: boolean) => void }) {
  const { laeuft, fehler, tu } = useAktion(onAktion)
  return (
    <main className="blatt">
      <h1>Einladung zu „{info.name}“</h1>
      <p>
        {info.leute === 1 ? "Bisher ist eine Person" : `Bisher sind ${info.leute} Leute`} in dieser Gruppe. Dort siehst du eure eigene Rangliste und wie weit alle heute sind.
      </p>
      <Fehler text={fehler} />
      <div className="unten">
        <button className="haupt" disabled={laeuft} onClick={async () => (await tu({ fn: "gruppe_beitreten", einladung })) && onFertig(true)}>
          Beitreten
        </button>
        <button className="neben" onClick={() => onFertig(false)}>
          Nicht beitreten
        </button>
      </div>
    </main>
  )
}

type SeiteProps = { gruppe: MeineGruppe; zeilen: Zeile[]; heute: Datum; onAktion: TuGruppe; onZurueck: () => void }

export function GruppenSeite({ gruppe: g, zeilen, heute, onAktion, onZurueck }: SeiteProps) {
  const [offen, setOffen] = useState<string | null>(null)
  const [frage, setFrage] = useState<"einladung" | "loeschen" | "verlassen" | null>(null)
  const [kopiert, setKopiert] = useState(false)
  const [name, setName] = useState(g.name)
  const { laeuft, fehler, tu } = useAktion(onAktion)
  const link = einladungsLink(g.einladung)
  const verwalte = async (was: "name" | "einladung" | "raus" | "leitung" | "loeschen", wert = "") => {
    const ok = await tu({ fn: "gruppe_verwalten", welche: g.id, was, wert })
    setFrage(null)
    setOffen(null)
    return ok
  }
  const kopieren = () =>
    navigator.clipboard?.writeText(link).then(
      () => setKopiert(true),
      () => {}
    )
  const einladen = async () => {
    try {
      if (navigator.share) await navigator.share({ text: `Mach mit in unserer Gruppe „${g.name}“ bei One More! ${link}` })
      else await kopieren()
    } catch {
      // Teilen abgebrochen
    }
  }
  const rekorde: [string, string][] = []
  if (g.rekorde.satz) rekorde.push(["Bester Satz", `${g.rekorde.satz.wert} von ${g.rekorde.satz.name}`])
  if (g.rekorde.tag) rekorde.push(["Meiste an einem Tag", `${g.rekorde.tag.wert} von ${g.rekorde.tag.name}`])
  if (g.rekorde.gemeinsam) rekorde.push(["Stärkster Tag zusammen", `${g.rekorde.gemeinsam.wert.toLocaleString("de-DE")} am ${tagText(g.rekorde.gemeinsam.datum)}`])

  return (
    <main className="seite">
      <button className="neben links" onClick={onZurueck}>
        Zurück zur Rangliste
      </button>
      <h1>{g.name}</h1>
      <button className="haupt" onClick={() => void einladen()}>
        Leute einladen
      </button>
      <details className="daten">
        <summary>QR-Code und Link</summary>
        <p>Mit der Handykamera scannen, dann öffnet sich die Einladung.</p>
        <QrCode text={link} name={`QR-Code mit der Einladung zu ${g.name}`} />
        <button className="neben links" onClick={() => void kopieren()}>
          {kopiert ? "Link kopiert" : "Link kopieren"}
        </button>
      </details>
      <Fehler text={fehler} />
      <section>
        <h2>{heute >= ERSTER_TAG ? `Heute, ${leuteText(g.leute.length)}` : leuteText(g.leute.length)}</h2>
        <ol className="rang mitglieder">
          {standHeute(zeilen, g).map((p) => (
            <MitgliedZeile
              key={p.name}
              p={p}
              text={heute >= ERSTER_TAG ? p.text : ""}
              anteil={heute >= ERSTER_TAG ? p.anteil : 0}
              verwaltbar={g.leitung && !p.ich}
              offen={offen === p.name}
              laeuft={laeuft}
              onOffen={() => setOffen(offen === p.name ? null : p.name)}
              onRaus={() => void verwalte("raus", p.name)}
              onLeitung={() => void verwalte("leitung", p.name)}
            />
          ))}
        </ol>
      </section>
      {rekorde.length > 0 && (
        <section>
          <h2>Gruppenrekorde</h2>
          <dl>
            {rekorde.map(([was, wert]) => (
              <div key={was}>
                <dt>{was}</dt>
                <dd>{wert}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {g.leitung && (
        <details className="daten">
          <summary>Gruppe verwalten</summary>
          <form
            className="felder"
            onSubmit={(e) => {
              e.preventDefault()
              void verwalte("name", name)
            }}
          >
            <label>
              Name der Gruppe
              <input required minLength={2} maxLength={30} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <button className="haupt" disabled={laeuft || name.trim() === g.name}>
              Namen speichern
            </button>
          </form>
          <p>Tippe oben auf einen Namen, um jemanden zu entfernen oder mit in die Leitung zu nehmen.</p>
          <div className="wett-knoepfe">
            <button className="neben" onClick={() => setFrage("einladung")}>
              Neuer Einladungslink
            </button>
            <button className="neben" onClick={() => setFrage("loeschen")}>
              Gruppe löschen
            </button>
          </div>
        </details>
      )}
      {frage ? (
        <div className="frage">
          <p>
            {frage === "einladung"
              ? "Der bisherige Link und der QR-Code gelten dann nicht mehr. Wer schon dabei ist, bleibt dabei."
              : frage === "loeschen"
                ? "Gruppe für alle löschen? Konten und Liegestütze bleiben erhalten."
                : "Gruppe verlassen? Zurück kommst du nur mit einer Einladung."}
          </p>
          <button
            className={frage === "einladung" ? "haupt" : "gefahr"}
            disabled={laeuft}
            onClick={async () => {
              if (frage === "einladung") {
                if (await verwalte("einladung")) setKopiert(false)
              } else if (frage === "loeschen" ? await verwalte("loeschen") : await tu({ fn: "gruppe_verlassen", welche: g.id })) onZurueck()
            }}
          >
            {frage === "einladung" ? "Neuen Link erstellen" : frage === "loeschen" ? "Endgültig löschen" : "Verlassen"}
          </button>
          <button className="neben" disabled={laeuft} onClick={() => setFrage(null)}>
            Abbrechen
          </button>
        </div>
      ) : (
        <button className="neben links" onClick={() => setFrage("verlassen")}>
          Gruppe verlassen
        </button>
      )}
    </main>
  )
}

type ZeileProps = {
  p: Mitglied
  text: string
  anteil: number
  verwaltbar: boolean
  offen: boolean
  laeuft: boolean
  onOffen: () => void
  onRaus: () => void
  onLeitung: () => void
}

function MitgliedZeile({ p, text, anteil, verwaltbar, offen, laeuft, onOffen, onRaus, onLeitung }: ZeileProps) {
  const inhalt = (
    <strong>
      {p.name}
      {p.leitung && " (Leitung)"}
      {text && <small>{text}</small>}
    </strong>
  )
  return (
    <li className={p.ich ? "ich" : ""} style={{ "--anteil": anteil } as React.CSSProperties}>
      {verwaltbar ? (
        <button aria-expanded={offen} onClick={onOffen}>
          {inhalt}
        </button>
      ) : (
        inhalt
      )}
      {offen && (
        <div className="wett-knoepfe">
          <button className="neben" disabled={laeuft} onClick={onRaus}>
            Entfernen
          </button>
          {!p.leitung && (
            <button className="neben" disabled={laeuft} onClick={onLeitung}>
              In die Leitung
            </button>
          )}
        </div>
      )}
    </li>
  )
}
