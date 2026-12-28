import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react"
import type { Frame } from "../features/rep-counter/domain/types"
import { TestdatenTeilen } from "../zaehlen/testdaten"
import { erstelleTon } from "../zaehlen/ton"
import type { Ton } from "../zaehlen/ton"
import { Position, Zaehlen } from "../zaehlen/zaehl-seite"
import { ErinnerungWahl } from "./erinnerung-wahl"
import { FARBEN, gemerkteFarbe, waehleFarbe } from "./farbe"
import { Feier } from "./feier"
import { Heute } from "./heute"
import { Jahr } from "./jahr"
import { Anmelden, KontoBereich, NeuerCode } from "./konto"
import { Kopf } from "./logo"
import { abgleichen, gruppeAusAdresse, istWeg, ladeKonto, verbinde } from "./online"
import type { Konto, Zeile } from "./online"
import { Rangliste } from "./rangliste"
import { beispiel, datumBerlin, lade, lage, LEER, plusEins, stufeGeschafft } from "./tage"
import type { Datum } from "./tage"

const SPEICHER = "liegestuetze-365"
const KONTO = "liegestuetze-365-konto"
/** Etwa fünf Minuten; danach wird nichts mehr für die Testdaten gemerkt. */
const MAX_BILDER = 6000

/** Nur im Testserver: ?beispiel zeigt Tag 23, ohne etwas zu speichern; ?beispiel=feier die Feier. */
const FRAGE = new URLSearchParams(location.search).get("beispiel")
const BEISPIEL = import.meta.env.DEV && FRAGE !== null
/** Testwerkzeug; fehlt in der fertigen App. */
const Aufnahme = import.meta.env.DEV ? lazy(() => import("../zaehlen/aufnahme")) : null

const BEISPIEL_LISTE: Zeile[] | undefined = BEISPIEL
  ? [["Eisenbert", 23], ["Frau Planke", 23], ["Du", 22], ["Kniefrei", 19], ["Montagsheld", 12]].map(
      ([name, serie]) => ({
        name: String(name),
        gruppe: "januar",
        serie: Number(serie),
        gesamt: Number(serie) * 12,
        heute: serie === 23,
        ich: name === "Du",
      })
    )
  : undefined

const lies = (schluessel: string) => {
  try {
    return localStorage.getItem(schluessel)
  } catch {
    return null
  }
}
const schreib = (schluessel: string, wert: object | null) => {
  try {
    if (wert) localStorage.setItem(schluessel, JSON.stringify(wert))
    else localStorage.removeItem(schluessel)
  } catch {
    // Speicher gesperrt (privater Modus): gilt nur bis zum Schließen.
  }
}

function anfang() {
  if (BEISPIEL) return beispiel(datumBerlin())
  return lade(lies(SPEICHER))
}

const REITER = ["Heute", "Rangliste", "Mein Jahr"] as const
type Reiter = (typeof REITER)[number]

export function App() {
  const [stand, setStand] = useState(anfang)
  const [heute, setHeute] = useState(() => datumBerlin())
  const [reiter, setReiter] = useState<Reiter>("Heute")
  const [aufbau, setAufbau] = useState(false)
  const [satz, setSatz] = useState<{
    ton: Ton
    vorher: number
    ziel: number | null
    /** Der ganze Satz zählt für den Tag, an dem er begann. Beim Üben null. */
    datum: Datum | null
  } | null>(null)
  const [ergebnis, setErgebnis] = useState<number | null>(null)
  const [feier, setFeier] = useState<number | null>(BEISPIEL && FRAGE === "feier" ? 22 : null)
  const [farbe, setFarbe] = useState(gemerkteFarbe)
  const frames = useRef<Frame[]>([])

  const [konto, setKonto] = useState<Konto | null>(() => (BEISPIEL ? null : ladeKonto(lies(KONTO))))
  const [neu, setNeu] = useState(false)
  const [anmelden, setAnmelden] = useState(!konto && !BEISPIEL)
  const [online, setOnline] = useState<"offen" | "ok" | "fehler" | "weg">("offen")
  const [version, setVersion] = useState(0)

  const standJetzt = useRef(stand)
  useEffect(() => {
    standJetzt.current = stand
    if (!BEISPIEL) schreib(SPEICHER, stand.start ? stand : null)
  }, [stand])
  useEffect(() => {
    if (!BEISPIEL) schreib(KONTO, konto)
  }, [konto])

  // Abgleich beim Öffnen, nach jedem Satz, beim Zurückkommen und wenn das Netz wieder da ist.
  const code = konto?.code
  const codeJetzt = useRef(code)
  codeJetzt.current = code
  const abgleich = useCallback(async () => {
    if (!code) return
    try {
      const { start, tage } = await abgleichen(code, standJetzt.current)
      // Inzwischen abgemeldet oder gelöscht: Die Antwort gehört nicht mehr hierher.
      if (codeJetzt.current !== code) return
      setStand((s) => verbinde(s, { start, tage }))
      setOnline("ok")
      setVersion((v) => v + 1)
    } catch (e) {
      if (codeJetzt.current === code) setOnline(istWeg(e) ? "weg" : "fehler")
    }
  }, [code])
  useEffect(() => {
    void abgleich()
    const da = () => document.visibilityState === "visible" && void abgleich()
    window.addEventListener("online", da)
    document.addEventListener("visibilitychange", da)
    return () => {
      window.removeEventListener("online", da)
      document.removeEventListener("visibilitychange", da)
    }
  }, [abgleich])

  // Nach Mitternacht oder beim Zurückkommen in die App den Tag neu bestimmen.
  useEffect(() => {
    const pruefe = () => setHeute(datumBerlin())
    const uhr = setInterval(pruefe, 30_000)
    document.addEventListener("visibilitychange", pruefe)
    return () => {
      clearInterval(uhr)
      document.removeEventListener("visibilitychange", pruefe)
    }
  }, [])

  const merken = useCallback((f: Frame) => {
    if (frames.current.length < MAX_BILDER) frames.current.push(f)
  }, [])
  const satzDatum = satz?.datum
  const onRep = useCallback(
    () => setStand((s) => plusEins(s, satzDatum ?? datumBerlin())),
    [satzDatum]
  )

  const l = lage(stand, heute)

  const starten = () => {
    frames.current = []
    setAufbau(false)
    setErgebnis(null)
    setSatz({
      ton: erstelleTon(),
      vorher: l.phase === "laeuft" ? l.heute : 0,
      ziel: l.phase === "laeuft" ? l.tag : null,
      datum: l.phase === "laeuft" ? heute : null,
    })
  }

  if (satz)
    return (
      <Zaehlen
        ton={satz.ton}
        vorher={satz.vorher}
        ziel={satz.ziel}
        onFrame={merken}
        onRep={onRep}
        onFertig={(anzahl) => {
          satz.ton.close()
          setSatz(null)
          if (anzahl === null) {
            setAufbau(true)
            return
          }
          if (stufeGeschafft(satz.vorher, anzahl, satz.ziel)) setFeier(satz.ziel)
          setErgebnis(anzahl)
          void abgleich()
        }}
      />
    )

  if (anmelden)
    return (
      <Anmelden
        gruppe={gruppeAusAdresse(location.hash)}
        vorStart={l.phase === "vorher"}
        onKonto={(k, istNeu) => {
          setKonto(k)
          setNeu(istNeu)
          setAnmelden(false)
        }}
        onSpaeter={() => setAnmelden(false)}
      />
    )
  if (konto && neu) return <NeuerCode konto={konto} onWeiter={() => setNeu(false)} />

  if (aufbau)
    return (
      <main className="blatt">
        <h1>Stell dein Handy schräg vor dich</h1>
        <Position />
        <p>
          Etwa 2 m Abstand, hochkant und angelehnt. Dein ganzer Körper muss im Bild sein, auch die
          Beine.
        </p>
        <p className="leise">Das Kamerabild bleibt auf deinem Handy.</p>
        <div className="unten">
          <button className="haupt" onClick={starten}>
            Kamera starten
          </button>
          <button className="neben" onClick={() => setAufbau(false)}>
            Zurück
          </button>
        </div>
      </main>
    )

  if (feier !== null)
    return (
      <Feier stufe={feier} serie={l.phase === "vorher" ? 0 : l.serie}>
        <div className="unten">
          <button className="haupt" onClick={() => setFeier(null)}>
            Weiter
          </button>
        </div>
      </Feier>
    )

  if (ergebnis !== null)
    return (
      <main className="blatt">
        <h1>
          {ergebnis === 0
            ? "In diesem Satz wurde nichts gezählt"
            : `${ergebnis} ${ergebnis === 1 ? "Liegestütz" : "Liegestütze"} in diesem Satz`}
        </h1>
        {l.phase === "vorher" && <p>Das war zum Üben. Gezählt wird ab dem 1. Januar.</p>}
        {frames.current.length > 0 && (
          <TestdatenTeilen frames={frames.current} gezaehlt={ergebnis} />
        )}
        {Aufnahme && frames.current.length > 0 && (
          <Suspense>
            <Aufnahme frames={frames.current} gezaehlt={ergebnis} />
          </Suspense>
        )}
        <div className="unten">
          <button className="haupt" onClick={() => setErgebnis(null)}>
            Weiter
          </button>
          <button className="neben" onClick={starten}>
            Noch ein Satz
          </button>
        </div>
      </main>
    )

  return (
    <div className="app">
      <Kopf />
      {reiter === "Heute" && <Heute lage={l} onZaehlen={() => setAufbau(true)} />}
      {reiter === "Rangliste" && (
        <Rangliste
          konto={konto}
          version={version}
          beispiel={BEISPIEL_LISTE}
          onAnmelden={() => setAnmelden(true)}
        />
      )}
      {reiter === "Mein Jahr" && (
        <Jahr lage={l}>
          {konto ? (
            <>
              {online === "fehler" && (
                <p role="status" className="fehler">
                  Dein Stand ist noch nicht online gespeichert. Ich versuche es wieder, sobald du die
                  App öffnest.
                </p>
              )}
              <KontoBereich
                konto={konto}
                online={online}
                onWeg={() => {
                  setStand(LEER)
                  setKonto(null)
                  setOnline("offen")
                  setReiter("Heute")
                  setAnmelden(true)
                }}
              />
            </>
          ) : (
            <button className="neben links" onClick={() => setAnmelden(true)}>
              Anmelden und online speichern
            </button>
          )}
          <ErinnerungWahl />
          <h2>Aussehen</h2>
          <div className="umschalter">
            {FARBEN.map(([f, name]) => (
              <button
                key={f}
                aria-pressed={f === farbe}
                onClick={() => {
                  waehleFarbe(f)
                  setFarbe(f)
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </Jahr>
      )}
      <nav>
        {REITER.map((r) => (
          <button key={r} aria-current={r === reiter ? "page" : undefined} onClick={() => setReiter(r)}>
            {r}
          </button>
        ))}
      </nav>
    </div>
  )
}
