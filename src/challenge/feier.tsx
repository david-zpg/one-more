import { Zeichen } from "./logo"
import { TAGE } from "./tage"

type Props = { stufe: number; serie: number; children: React.ReactNode }

/** Erscheint nach dem Satz, mit dem die Tagesstufe geschafft ist. */
export function Feier({ stufe, serie, children }: Props) {
  return (
    <main className="blatt feier">
      <Zeichen />
      <h1>Stufe {stufe} geschafft</h1>
      <p>
        {serie > 1 && `${serie} Tage in Folge. `}
        {stufe === TAGE ? "Das war die letzte Stufe." : "Morgen einer mehr."}
      </p>
      {children}
    </main>
  )
}
