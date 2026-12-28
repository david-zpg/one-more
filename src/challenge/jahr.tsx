import { LevelStand } from "./abzeichen-ansicht"
import type { Best } from "./challenges"
import { TAGE } from "./tage"
import type { Lage } from "./tage"

type Props = { lage: Lage; best: Best; besterTag: number; children?: React.ReactNode }

export function Jahr({ lage: l, best, besterTag, children }: Props) {
  const da = l.phase === "vorher" ? null : l
  const tage = (n: number) => `${n} ${n === 1 ? "Tag" : "Tage"}`
  const fertig = da ? da.geschafft.filter(Boolean).length : 0
  const pfad = (passt: (i: number) => boolean) =>
    Array.from({ length: TAGE }, (_, i) => (passt(i) ? `M${i} ${TAGE}V${TAGE - i - 1}H${i + 1}V${TAGE}Z` : "")).join("")
  const vergangen = da ? (da.phase === "vorbei" ? TAGE : da.phase === "aus" ? da.tag : da.tag - 1) : 0
  return (
    <main className="seite">
      <h1>Mein Jahr</h1>
      <svg
        className="keil"
        viewBox={`0 0 ${TAGE} ${TAGE}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${fertig} von ${TAGE} Stufen geschafft`}
      >
        <path className="kommt" d={pfad((i) => i >= vergangen)} />
        <path className="nein" d={pfad((i) => i < vergangen && !da?.geschafft[i])} />
        <path className="ja" d={pfad((i) => Boolean(da?.geschafft[i]))} />
      </svg>
      <LevelStand gesamt={da?.gesamt ?? 0} />
      <dl>
        <div>
          <dt>Geschaffte Stufen</dt>
          <dd>{fertig} von 365</dd>
        </div>
        <div>
          <dt>Liegestütze insgesamt</dt>
          <dd>{(da?.gesamt ?? 0).toLocaleString("de")}</dd>
        </div>
        <div>
          <dt>Aktuelle Serie</dt>
          <dd>{tage(da?.serie ?? 0)}</dd>
        </div>
        <div>
          <dt>Längste Serie</dt>
          <dd>{tage(da?.laengste ?? 0)}</dd>
        </div>
        <div>
          <dt>Bester Tag</dt>
          <dd>{besterTag}</dd>
        </div>
        <div>
          <dt>Bester Satz</dt>
          <dd>{best.satz ?? 0}</dd>
        </div>
      </dl>
      {children}
    </main>
  )
}
