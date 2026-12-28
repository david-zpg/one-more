import { PLUS, WORT, ZEICHEN } from "./logo-pfade"

/** Das O mit dem Plus. */
export function Zeichen() {
  return (
    <svg className="zeichen" viewBox="355 325 582 420" aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d={ZEICHEN} />
      <path className="plus" d={PLUS} />
    </svg>
  )
}

export function Kopf() {
  return (
    <header className="kopf" role="img" aria-label="One More">
      <Zeichen />
      <svg className="wort" viewBox="112 800 1030 130" aria-hidden="true">
        <path fill="currentColor" fillRule="evenodd" d={WORT} />
      </svg>
    </header>
  )
}
