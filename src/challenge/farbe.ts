export const FARBEN = [
  ["handy", "Wie Handy"],
  ["hell", "Hell"],
  ["dunkel", "Dunkel"],
] as const
export type Farbe = (typeof FARBEN)[number][0]

const SPEICHER = "liegestuetze-365-farbe"
const handy = () => window.matchMedia("(prefers-color-scheme: dark)")

export const ladeFarbe = (text: string | null): Farbe =>
  FARBEN.find(([f]) => f === text)?.[0] ?? "handy"
export const istDunkel = (farbe: Farbe, handyDunkel: boolean) =>
  farbe === "dunkel" || (farbe === "handy" && handyDunkel)

export function gemerkteFarbe(): Farbe {
  try {
    return ladeFarbe(localStorage.getItem(SPEICHER))
  } catch {
    return "handy"
  }
}

function zeige(farbe: Farbe) {
  const dunkel = istDunkel(farbe, handy().matches)
  document.documentElement.toggleAttribute("data-dunkel", dunkel)
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dunkel ? "#020f1f" : "#f1f4f8")
}

export function waehleFarbe(farbe: Farbe) {
  try {
    localStorage.setItem(SPEICHER, farbe)
  } catch {
    // Speicher gesperrt: gilt bis zum Schließen.
  }
  zeige(farbe)
}

/** Beim Start, bevor etwas zu sehen ist. */
export function starteFarbe() {
  zeige(gemerkteFarbe())
  handy().addEventListener("change", () => zeige(gemerkteFarbe()))
}
