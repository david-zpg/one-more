import { useEffect, useState } from "react"
import { abstand, fehlerText, feuereAn, gesamtSumme, gruppenziel, platzieren, rufe, tagesstand, ZURUFE } from "./online"
import type { Gruppe, Konto, Wertung, Zeile } from "./online"
import { ERSTER_TAG } from "./tage"
import type { Datum } from "./tage"

const GRUPPEN: [Gruppe, string][] = [
  ["januar", "Start 1. Januar"],
  ["spaeter", "Später dabei"],
]

const WERTUNGEN: [Wertung, string][] = [
  ["serie", "Serie"],
  ["tag", "Heute"],
  ["woche", "Woche"],
  ["monat", "Monat"],
  ["gesamt", "Gesamt"],
  ["satz", "Bester Satz"],
]

type Props = {
  konto: Konto | null
  heute: Datum
  /** Ändert sich nach jedem Abgleich, dann wird neu geladen. */
  version: number
  beispiel?: Zeile[]
  /** Wen ich heute schon anfeuere: Name und Nummer des Zurufs. */
  gesendet: Record<string, number>
  onGesendet: (name: string, zuruf: number) => void
  onAnmelden: () => void
}

export function Rangliste({ konto, heute, version, beispiel, gesendet, onGesendet, onAnmelden }: Props) {
  const [zeilen, setZeilen] = useState<Zeile[] | null>(beispiel ?? null)
  const [fehler, setFehler] = useState("")
  const [gruppe, setGruppe] = useState<Gruppe | null>(null)
  const [nach, setNach] = useState<Wertung>("serie")
  const code = konto?.code
  const [offenBei, setOffenBei] = useState<string | null>(null)
  const anfeuern = async (name: string, zuruf: number) => {
    setOffenBei(null)
    try {
      if (code) await feuereAn(code, name, zuruf)
      onGesendet(name, zuruf)
      setFehler("")
    } catch (e) {
      setFehler(fehlerText(e))
    }
  }

  useEffect(() => {
    if (!code || beispiel) return
    let aktuell = true
    rufe<Zeile[]>("rangliste", { code }).then(
      (z) => {
        if (!aktuell) return
        setZeilen(z)
        setFehler("")
      },
      (e) => aktuell && setFehler(fehlerText(e))
    )
    return () => {
      aktuell = false
    }
  }, [code, version, beispiel])

  if (!konto && !beispiel)
    return (
      <main className="seite">
        <h1>Rangliste</h1>
        <p>Such dir einen Spitznamen aus, dann siehst du, wer noch mitmacht.</p>
        <button className="haupt" onClick={onAnmelden}>
          Mitmachen
        </button>
      </main>
    )

  // Zuerst die eigene Liste zeigen.
  const offen = gruppe ?? (zeilen?.find((z) => z.ich && !z.aus) ?? zeilen?.find((z) => z.ich))?.gruppe ?? "januar"
  const liste = platzieren(zeilen ?? [], offen, nach)
  const summe = gesamtSumme(zeilen ?? [])
  const ziel = gruppenziel(summe)
  const spitze = Math.max(1, ...liste.map((z) => z[nach] ?? 0))
  const meinPlatz = abstand(liste, nach)
  // Bei der Serie stehen oft alle auf Platz 1, da passt keine Siegertreppe.
  const treppe = nach !== "serie" && liste.filter((z) => (z[nach] ?? 0) > 0).length >= 3 ? liste.slice(0, 3) : []
  return (
    <main className="seite">
      <h1>Rangliste</h1>
      <div className="vorlagen wertung" role="group" aria-label="Wertung">
        {WERTUNGEN.map(([w, t]) => (
          <button key={w} aria-pressed={w === nach} onClick={() => setNach(w)}>
            {t}
          </button>
        ))}
      </div>
      {nach === "serie" && (
        <div className="umschalter">
          {GRUPPEN.map(([g, t]) => (
            <button key={g} aria-pressed={g === offen} onClick={() => setGruppe(g)}>
              {t}
            </button>
          ))}
        </div>
      )}
      {meinPlatz && <p className="mein-platz">{meinPlatz}</p>}
      {zeilen && (nach === "serie" || nach === "gesamt") && (
        <section className="ziel">
          <p>
            <span>Alle gemeinsam</span>
            <strong>
              {summe.toLocaleString("de")} von {ziel.toLocaleString("de")}
            </strong>
          </p>
          <div>
            <b style={{ width: `${(summe / ziel) * 100}%` }} />
          </div>
        </section>
      )}
      {fehler && (
        <p role="alert" className="fehler">
          {fehler}
        </p>
      )}
      {!zeilen && !fehler && <p>Rangliste lädt …</p>}
      {zeilen && liste.length === 0 && <p>Hier ist noch niemand.</p>}
      {treppe.length > 0 && (
        <ol className="sieger">
          {treppe.map((z) => (
            <li key={z.name} className={`platz${z.platz} ${z.ich ? "ich" : ""}`}>
              <strong>{z.name}</strong>
              <div>
                <b>{(z[nach] ?? 0).toLocaleString("de")}</b>
                <span>Platz {z.platz}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
      <ol className="rang">
        {liste.slice(treppe.length).map((z) => (
          <li
            key={z.name}
            className={`${z.ich ? "ich" : ""} ${z.aus ? "aus" : ""}`}
            style={{ "--anteil": (z[nach] ?? 0) / spitze } as React.CSSProperties}
          >
            <span>{z.platz}</span>
            <strong>
              {z.name}
              {z.ich && !beispiel && " (du)"}
              {nach === "serie" && heute >= ERSTER_TAG && <small>{tagesstand(z)}</small>}
            </strong>
            <strong>{(z[nach] ?? 0).toLocaleString("de")}</strong>
            {!z.ich && (
              <button
                className={gesendet[z.name] ? "feuer an" : "feuer"}
                aria-expanded={offenBei === z.name}
                aria-label={gesendet[z.name] ? `Zuruf für ${z.name} ändern` : `${z.name} anfeuern`}
                onClick={() => setOffenBei(offenBei === z.name ? null : z.name)}
              >
                {ZURUFE[(gesendet[z.name] ?? 1) - 1]}
              </button>
            )}
            {offenBei === z.name && (
              <div className="zurufe">
                {ZURUFE.map((e, i) => (
                  <button key={e} aria-label={`Mit ${e} anfeuern`} onClick={() => void anfeuern(z.name, i + 1)}>
                    {e}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>
    </main>
  )
}
