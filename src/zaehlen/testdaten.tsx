import { useState } from "react"
import type { Frame } from "../features/rep-counter/domain/types"
import { teileDatei, testdatei } from "./teilen"

/** Nur für die Testphase: schickt die Körperpunkte freiwillig über das Teilen-Menü. */
export function TestdatenTeilen({ frames, gezaehlt }: { frames: Frame[]; gezaehlt: number }) {
  const [echt, setEcht] = useState("")
  const [stand, setStand] = useState<"offen" | "geteilt" | "gespeichert">("offen")

  const teilen = async (e: React.FormEvent) => {
    e.preventDefault()
    const datei = testdatei(frames, Number(echt), gezaehlt, navigator.userAgent)
    const ergebnis = await teileDatei(datei)
    if (ergebnis !== "abgebrochen") setStand(ergebnis)
  }

  if (stand === "geteilt")
    return (
      <p className="testdaten" role="status">
        Danke fürs Testen!
      </p>
    )
  if (stand === "gespeichert")
    return (
      <p className="testdaten" role="status">
        Danke! Die Datei liegt jetzt in deinen Downloads. Schick sie bitte der Person, von der du
        den Link hast.
      </p>
    )
  return (
    <form className="testdaten" onSubmit={teilen}>
      <strong>Hilf mit, das Zählen zu verbessern</strong>
      <label>
        Wie viele waren es wirklich?
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={999}
          step={1}
          required
          value={echt}
          onChange={(e) => setEcht(e.target.value)}
        />
      </label>
      <button>Testdaten teilen</button>
      <span className="klein">
        Freiwillig. Die Datei enthält deine Körperpunkte als Zahlen, beide Zählungen und den Typ von
        Handy und Browser. Kein Foto, kein Video.
      </span>
    </form>
  )
}
