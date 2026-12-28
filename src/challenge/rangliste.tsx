import { useEffect, useState } from "react"
import { fehlerText, gruppenziel, platzieren, rufe } from "./online"
import type { Gruppe, Konto, Zeile } from "./online"

const GRUPPEN: [Gruppe, string][] = [
  ["januar", "Start 1. Januar"],
  ["spaeter", "Später dabei"],
]

type Props = {
  konto: Konto | null
  /** Ändert sich nach jedem Abgleich, dann wird neu geladen. */
  version: number
  beispiel?: Zeile[]
  onAnmelden: () => void
}

export function Rangliste({ konto, version, beispiel, onAnmelden }: Props) {
  const [zeilen, setZeilen] = useState<Zeile[] | null>(beispiel ?? null)
  const [fehler, setFehler] = useState("")
  const [gruppe, setGruppe] = useState<Gruppe | null>(null)
  const [nach, setNach] = useState<"serie" | "gesamt">("serie")
  const code = konto?.code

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
  const offen = gruppe ?? zeilen?.find((z) => z.ich)?.gruppe ?? "januar"
  const liste = platzieren(zeilen ?? [], offen, nach)
  const summe = (zeilen ?? []).reduce((s, z) => s + z.gesamt, 0)
  const ziel = gruppenziel(summe)
  const spitze = Math.max(1, liste[0]?.[nach] ?? 1)
  return (
    <main className="seite">
      <h1>{nach === "serie" ? "Tage in Folge" : "Liegestütze gesamt"}</h1>
      <button className="neben links" onClick={() => setNach(nach === "serie" ? "gesamt" : "serie")}>
        {nach === "serie" ? "Nach Gesamtzahl ordnen" : "Nach Tagen in Folge ordnen"}
      </button>
      <div className="umschalter">
        {GRUPPEN.map(([g, t]) => (
          <button key={g} aria-pressed={g === offen} onClick={() => setGruppe(g)}>
            {t}
          </button>
        ))}
      </div>
      {zeilen && (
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
      <ol className="rang">
        {liste.map((z) => (
          <li
            key={z.name}
            className={z.ich ? "ich" : undefined}
            style={{ "--anteil": z[nach] / spitze } as React.CSSProperties}
          >
            <span>{z.platz}</span>
            <strong>
              {z.name}
              {z.ich && !beispiel && " (du)"}
              {z.heute && <small>heute geschafft</small>}
            </strong>
            <strong>{z[nach].toLocaleString("de")}</strong>
          </li>
        ))}
      </ol>
    </main>
  )
}
