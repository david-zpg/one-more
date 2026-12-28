import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react"
import type { Frame } from "../features/rep-counter/domain/types"
import { TestdatenTeilen } from "../zaehlen/testdaten"
import { erstelleTon } from "../zaehlen/ton"
import type { Ton } from "../zaehlen/ton"
import { Position, Zaehlen } from "../zaehlen/zaehl-seite"
import { abzeichen } from "./abzeichen"
import { AbzeichenListe } from "./abzeichen-ansicht"
import { CHALLENGES, istBesser, ladeBest, verbindeBest, wertText } from "./challenges"
import type { Art, Best, BestZeile } from "./challenges"
import { bildInhalt } from "./bild"
import { BildTeilen } from "./bild-ansicht"
import { Challenges } from "./challenges-seite"
import { ErinnerungWahl } from "./erinnerung-wahl"
import { FARBEN, gemerkteFarbe, waehleFarbe } from "./farbe"
import { Feier } from "./feier"
import { Heute } from "./heute"
import { Jahr } from "./jahr"
import { Kalender } from "./kalender-ansicht"
import { Anmelden, KontoBereich, NeuerCode } from "./konto"
import { Kopf } from "./logo"
import { abgleichen, fehlerText, gruppeAusAdresse, holeBestwerte, holeTraining, holeWettbewerbe, holeZurufe, istWeg, ladeKonto, rufe, sendeSaetze, starteNeu, verbinde, zurufText } from "./online"
import type { Konto, Zeile, Zurufe } from "./online"
import { Rangliste } from "./rangliste"
import { ladeSaetze, merke, ohneGesendete } from "./saetze"
import type { Satz } from "./saetze"
import { mitOffenen } from "./statistik"
import type { Training } from "./statistik"
import { Statistik } from "./statistik-ansicht"
import { beispiel, datumBerlin, lade, lage, LEER, neuStart, plusEins, stufeGeschafft } from "./tage"
import type { Datum } from "./tage"
import { fortschritt, plusTage, zustand } from "./wettbewerbe"
import type { Wettbewerb } from "./wettbewerbe"

const SPEICHER = "liegestuetze-365"
const KONTO = "liegestuetze-365-konto"
const BEST = "liegestuetze-365-best"
const SAETZE = "liegestuetze-365-saetze"
const KEINE_ZURUFE: Zurufe = { bekommen: [], gesendet: {} }
/** Etwa fünf Minuten; danach wird nichts mehr für die Testdaten gemerkt. */
const MAX_BILDER = 6000

/** Nur im Testserver: ?beispiel zeigt Tag 23, ohne etwas zu speichern; =feier die Feier, =aus das Ausscheiden. */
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
        tag: name === "Du" ? 14 : serie === 23 ? 23 : 0,
        woche: Number(serie) * 6 - (name === "Du" ? 20 : 0),
        monat: Number(serie) * 12,
        satz: Number(serie) - 4,
        heute: serie === 23,
        ich: name === "Du",
        aus: name === "Kniefrei" ? 20 : name === "Montagsheld" ? 13 : null,
      })
    )
  : undefined

const BEISPIEL_BEST: Best = BEISPIEL ? { minute: 31, pausenlos: 38, zeit50: 1124, satz: 18 } : {}
const BEISPIEL_BESTLISTE: BestZeile[] = BEISPIEL
  ? [
      { art: "minute", name: "Eisenbert", wert: 44, ich: false },
      { art: "minute", name: "Du", wert: 31, ich: true },
      { art: "minute", name: "Kniefrei", wert: 27, ich: false },
    ]
  : []
const BEISPIEL_ZURUFE: Zurufe = BEISPIEL
  ? { bekommen: [{ von: "Eisenbert", zuruf: 2 }, { von: "Kniefrei", zuruf: 1 }], gesendet: { "Frau Planke": 3 } }
  : KEINE_ZURUFE

const person = (name: string, wert: number, mehr: object = {}) => ({ name, wert, heute: 0, aus: null, wann: null, ich: name === "Du", ...mehr })
const BEISPIEL_WETT: Wettbewerb[] | null = BEISPIEL
  ? (() => {
      const h = datumBerlin()
      const w = { plus: 0, max: null, meins: false, dabei: true, von: "Eisenbert" }
      return [
        { ...w, id: "1", name: "Road to 1K", art: "zuerst", ziel: 1000, start: plusTage(h, -9), ende: plusTage(h, 20), leute: [person("Du", 367), person("Eisenbert", 412), person("Kniefrei", 120)] },
        { ...w, id: "2", name: "Perfect Week", art: "taeglich", ziel: 20, start: plusTage(h, -3), ende: plusTage(h, 3), leute: [person("Du", 3, { heute: 14 }), person("Kniefrei", 1, { aus: 2 })] },
        { ...w, id: "3", name: "Teamwork", art: "gemeinsam", ziel: 10000, start: plusTage(h, 2), ende: plusTage(h, 31), dabei: false, leute: [person("Frau Planke", 0), person("Eisenbert", 0)] },
        { ...w, id: "4", name: "Weekend Warrior", art: "meiste", ziel: 1, start: plusTage(h, -8), ende: plusTage(h, -7), leute: [person("Du", 60), person("Frau Planke", 88)] },
      ] as Wettbewerb[]
    })()
  : null

const BEISPIEL_TRAINING: Training = BEISPIEL
  ? Object.fromEntries(Object.entries(beispiel(datumBerlin()).tage).map(([d, n]) => [d, { saetze: Math.ceil(n / 12), dauer: n * 3 }]))
  : {}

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
  if (BEISPIEL) {
    const b = beispiel(datumBerlin())
    if (FRAGE === "aus") b.tage[Object.keys(b.tage)[17]] = 3
    return b
  }
  return lade(lies(SPEICHER))
}

const REITER = ["Heute", "Challenges", "Rangliste", "Mein Jahr"] as const
type Reiter = (typeof REITER)[number]

export function App() {
  const [stand, setStand] = useState(anfang)
  const [heute, setHeute] = useState(() => datumBerlin())
  const [reiter, setReiter] = useState<Reiter>("Heute")
  const [aufbau, setAufbau] = useState<{ art: Art | null } | null>(null)
  const [satz, setSatz] = useState<{
    ton: Ton
    art: Art | null
    /** Abzeichen, die es vor diesem Satz schon gab. */
    abzeichen: string[]
    vorher: number
    ziel: number | null
    /** Der ganze Satz zählt für den Tag, an dem er begann. Beim Üben null. */
    datum: Datum | null
  } | null>(null)
  const [ergebnis, setErgebnis] = useState<{
    anzahl: number
    art: Art | null
    wert: number | null
    rekord: boolean
    abzeichen: string[]
  } | null>(null)
  const [best, setBest] = useState<Best>(() => (BEISPIEL ? BEISPIEL_BEST : ladeBest(lies(BEST))))
  const [bestliste, setBestliste] = useState(BEISPIEL_BESTLISTE)
  const [zurufe, setZurufe] = useState(BEISPIEL_ZURUFE)
  const [wettbewerbe, setWettbewerbe] = useState(BEISPIEL_WETT)
  const [training, setTraining] = useState(BEISPIEL_TRAINING)
  const [wettFehler, setWettFehler] = useState(false)
  const [feier, setFeier] = useState<number | null>(BEISPIEL && FRAGE === "feier" ? 22 : null)
  const [farbe, setFarbe] = useState(gemerkteFarbe)
  const [bildOffen, setBildOffen] = useState(false)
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

  /** Sätze, die noch nicht online sind. */
  const [saetze, setSaetze] = useState<Satz[]>(() => (BEISPIEL ? [] : ladeSaetze(lies(SAETZE))))
  const saetzeJetzt = useRef(saetze)
  useEffect(() => {
    saetzeJetzt.current = saetze
    if (!BEISPIEL) schreib(SAETZE, saetze.length ? saetze : null)
  }, [saetze])
  const laufend = useRef<Satz | null>(null)

  const bestJetzt = useRef(best)
  useEffect(() => {
    bestJetzt.current = best
    if (!BEISPIEL) schreib(BEST, best)
  }, [best])

  // Abgleich beim Öffnen, nach jedem Satz, beim Zurückkommen und wenn das Netz wieder da ist.
  const code = konto?.code
  const codeJetzt = useRef(code)
  codeJetzt.current = code
  const abgleich = useCallback(async () => {
    if (!code) return
    try {
      const offen = saetzeJetzt.current.slice(0, 200)
      if (offen.length) {
        await sendeSaetze(code, offen)
        if (codeJetzt.current !== code) return
        setSaetze((s) => ohneGesendete(s, offen))
      }
      const { start, tage, versuche } = await abgleichen(code, standJetzt.current)
      // Inzwischen abgemeldet oder gelöscht: Die Antwort gehört nicht mehr hierher.
      if (codeJetzt.current !== code) return
      setStand((s) => verbinde(s, { start, tage, versuche }))
      setOnline("ok")
      setVersion((v) => v + 1)
      // Beiwerk: Klappt das nicht, läuft der Rest trotzdem.
      const [b, z, w, t] = await Promise.allSettled([
        holeBestwerte(code, bestJetzt.current),
        holeZurufe(code),
        holeWettbewerbe(code),
        holeTraining(code),
      ])
      if (codeJetzt.current !== code) return
      if (b.status === "fulfilled") {
        setBestliste(b.value)
        const eigene = Object.fromEntries(b.value.filter((x) => x.ich).map((x) => [x.art, x.wert])) as Best
        setBest((alt) => verbindeBest(alt, eigene))
      }
      if (z.status === "fulfilled") setZurufe(z.value)
      if (t.status === "fulfilled") setTraining(t.value)
      setWettFehler(w.status === "rejected")
      if (w.status === "fulfilled") setWettbewerbe(w.value)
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
  const satzArt = satz?.art
  const onRep = useCallback(
    () => {
      setStand((s) => plusEins(s, satzDatum ?? datumBerlin()))
      if (!satzDatum) return
      // Nach jedem Liegestütz merken: Schließt jemand die App mitten im Satz, fehlt trotzdem nichts.
      const alt = laufend.current
      const jetzt = new Date()
      const satz: Satz = alt
        ? { ...alt, anzahl: alt.anzahl + 1, dauer: Math.min(86400, Math.round((+jetzt - Date.parse(alt.beginn)) / 1000)) }
        : { id: crypto.randomUUID(), datum: satzDatum, beginn: jetzt.toISOString(), dauer: 0, anzahl: 1, art: satzArt ?? null }
      laufend.current = satz
      setSaetze((s) => merke(s, satz))
    },
    [satzDatum, satzArt]
  )

  const l = lage(stand, heute)
  const trainingAlle = mitOffenen(training, saetze)

  const alleAbzeichen = abzeichen(l, best)
  const erreicht = alleAbzeichen.filter((a) => a.ist >= a.ziel)

  const starten = (art: Art | null) => {
    frames.current = []
    laufend.current = null
    setAufbau(null)
    setErgebnis(null)
    setSatz({
      ton: erstelleTon(),
      art,
      abzeichen: erreicht.map((a) => a.id),
      vorher: l.phase === "laeuft" ? l.heute : 0,
      ziel: l.phase === "laeuft" ? l.tag : null,
      datum: l.phase === "laeuft" || l.phase === "aus" ? heute : null,
    })
  }

  if (satz)
    return (
      <Zaehlen
        ton={satz.ton}
        vorher={satz.vorher}
        ziel={satz.ziel}
        art={satz.art}
        onFrame={merken}
        onRep={onRep}
        onFertig={(anzahl, wert) => {
          satz.ton.close()
          setSatz(null)
          if (anzahl === null) {
            setAufbau({ art: satz.art })
            return
          }
          if (stufeGeschafft(satz.vorher, anzahl, satz.ziel)) setFeier(satz.ziel)
          // Vor dem Start ist alles Übung, auch die Rekorde.
          const neu: Best = {}
          if (l.phase !== "vorher") {
            if (anzahl > 0) neu.satz = anzahl
            if (satz.art && wert) neu[satz.art] = wert
          }
          const rekord = satz.art
            ? neu[satz.art] !== undefined && istBesser(satz.art, neu[satz.art]!, best[satz.art])
            : neu.satz !== undefined && best.satz !== undefined && neu.satz > best.satz
          // Gleich merken, damit der Abgleich unten den neuen Wert mitschickt.
          bestJetzt.current = verbindeBest(best, neu)
          setBest(bestJetzt.current)
          setErgebnis({ anzahl, art: satz.art, wert, rekord, abzeichen: satz.abzeichen })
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
          <button className="haupt" onClick={() => starten(aufbau.art)}>
            Kamera starten
          </button>
          <button className="neben" onClick={() => setAufbau(null)}>
            Zurück
          </button>
        </div>
      </main>
    )

  const inhalt = bildInhalt(l)
  if (bildOffen && inhalt) return <BildTeilen inhalt={inhalt} onZurueck={() => setBildOffen(false)} />

  if (feier !== null)
    return (
      <Feier stufe={feier} serie={l.phase === "vorher" ? 0 : l.serie}>
        <div className="unten">
          <button className="haupt" onClick={() => setFeier(null)}>
            Weiter
          </button>
          {inhalt && (
            <button className="neben" onClick={() => setBildOffen(true)}>
              Bild teilen
            </button>
          )}
        </div>
      </Feier>
    )

  if (ergebnis !== null) {
    const challenge = CHALLENGES.find((c) => c.art === ergebnis.art)
    const neue = erreicht.filter((a) => !ergebnis.abzeichen.includes(a.id))
    const zaehltFuer = (wettbewerbe ?? []).filter(
      (w) => w.dabei && zustand(w, heute) === "laeuft" && !w.leute.some((p) => p.ich && p.aus)
    )
    const saetze = `${ergebnis.anzahl} ${ergebnis.anzahl === 1 ? "Liegestütz" : "Liegestütze"}`
    return (
      <main className="blatt">
        <h1>
          {ergebnis.anzahl === 0
            ? "In diesem Satz wurde nichts gezählt"
            : challenge && ergebnis.wert
              ? `${wertText(challenge.art, ergebnis.wert)} ${challenge.einheit}`
              : `${saetze} in diesem Satz`}
        </h1>
        {challenge && ergebnis.anzahl > 0 && (
          <p>{ergebnis.wert ? challenge.name : `${challenge.name}: diesmal nicht geschafft. Gleich noch mal?`}</p>
        )}
        {ergebnis.rekord && <p className="rekord">Neuer Rekord!</p>}
        {neue.length > 0 && (
          <p className="rekord">
            {neue.length === 1 ? "Neues Abzeichen" : "Neue Abzeichen"}: {neue.map((a) => a.name).join(", ")}
          </p>
        )}
        {l.phase === "vorher" && <p>Das war zum Üben. Gezählt wird ab dem 1. Januar.</p>}
        {ergebnis.anzahl > 0 && zaehltFuer.length > 0 && (
          <section className="zaehlt-fuer">
            <h2>Zählt auch für</h2>
            <dl>
              {zaehltFuer.map((w) => (
                <div key={w.id}>
                  <dt>{w.name}</dt>
                  <dd>{fortschritt(w, heute)?.text}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {frames.current.length > 0 && (
          <TestdatenTeilen frames={frames.current} gezaehlt={ergebnis.anzahl} />
        )}
        {Aufnahme && frames.current.length > 0 && (
          <Suspense>
            <Aufnahme frames={frames.current} gezaehlt={ergebnis.anzahl} />
          </Suspense>
        )}
        <div className="unten">
          <button className="haupt" onClick={() => setErgebnis(null)}>
            Weiter
          </button>
          <button className="neben" onClick={() => starten(ergebnis.art)}>
            {challenge ? "Noch ein Versuch" : "Noch ein Satz"}
          </button>
        </div>
      </main>
    )
  }

  return (
    <div className="app">
      <Kopf />
      {reiter === "Heute" && (
        <Heute
          lage={l}
          zuruf={zurufText(zurufe.bekommen)}
          onZaehlen={() => setAufbau({ art: null })}
          onNeu={async () => {
            if (code) {
              // Erst alles vom Handy hochladen: Vielleicht war der Tag doch geschafft.
              await abgleich()
              try {
                await starteNeu(code)
              } catch (e) {
                return fehlerText(e)
              }
              await abgleich()
            } else setStand((s) => neuStart(s, heute))
            return ""
          }}
        />
      )}
      {reiter === "Challenges" && (
        <Challenges
          best={best}
          zeilen={bestliste}
          angemeldet={!!konto || BEISPIEL}
          onStart={(art) => setAufbau({ art })}
          wettbewerbe={wettbewerbe}
          fehler={wettFehler || online === "fehler"}
          heute={heute}
          onAnmelden={() => setAnmelden(true)}
          onAktion={async (a) => {
            if (!code) return ""
            try {
              if (a.art === "erstellen") await rufe("erstellen", { code, neu: a.angaben })
              else if (a.art === "mitmachen") await rufe("mitmachen", { code, welche: a.id, dabei: a.dabei })
              else await rufe("entfernen", { code, welche: a.id })
              setWettbewerbe(await holeWettbewerbe(code))
              return ""
            } catch (e) {
              return fehlerText(e)
            }
          }}
        />
      )}
      {reiter === "Rangliste" && (
        <Rangliste
          konto={konto}
          version={version}
          beispiel={BEISPIEL_LISTE}
          heute={BEISPIEL ? "2027-01-23" : heute}
          gesendet={zurufe.gesendet}
          onGesendet={(name, zuruf) => setZurufe((z) => ({ ...z, gesendet: { ...z.gesendet, [name]: zuruf } }))}
          onAnmelden={() => setAnmelden(true)}
        />
      )}
      {reiter === "Mein Jahr" && (
        <Jahr lage={l} best={best} besterTag={Math.max(0, ...Object.values(stand.tage))}>
          {inhalt && (
            <button className="neben links" onClick={() => setBildOffen(true)}>
              Bild teilen
            </button>
          )}
          <Kalender stand={stand} heute={heute} training={trainingAlle} />
          <Statistik stand={stand} heute={heute} training={trainingAlle} />
          <AbzeichenListe alle={alleAbzeichen} />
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
                  setBest({})
                  setSaetze([])
                  setBestliste([])
                  setZurufe(KEINE_ZURUFE)
                  setWettbewerbe(null)
                  setTraining({})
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
