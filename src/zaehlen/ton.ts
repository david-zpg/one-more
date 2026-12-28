import { sprecher } from "./satz"
import type { Ansage } from "./satz"

export type Ton = { rep: (zahl: number) => void; ende: () => void; close: () => void }

/** Im Tipp auf „Start“ aufrufen, sonst bleibt das iPhone stumm. */
export function erstelleTon(ansage: Ansage): Ton {
  if (ansage === "stumm") return { rep: () => {}, ende: () => {}, close: () => {} }
  const ctx = new AudioContext()
  void ctx.resume()
  const piep = (hoehe: number, dauer: number) => {
    if (ctx.state !== "running") void ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = hoehe
    gain.gain.setValueAtTime(0.4, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dauer)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + dauer)
  }
  const kurz = () => piep(880, 0.18)
  const stimme = ansage === "stimme" && "speechSynthesis" in window
  const sprich = (text: string, ende: () => void) => {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = "de-DE"
    u.rate = 1.2
    u.onend = ende
    // Keine Stimme auf dem Handy: dann wenigstens piepen.
    u.onerror = (e) => {
      ende()
      if (e.error !== "canceled" && e.error !== "interrupted") kurz()
    }
    speechSynthesis.speak(u)
  }
  // Das iPhone erlaubt die Stimme später nur, wenn sie schon beim Tippen einmal sprach.
  if (stimme) {
    speechSynthesis.cancel()
    sprich(" ", () => {})
  }
  return {
    rep: stimme ? sprecher(sprich, kurz, () => performance.now()) : kurz,
    ende: () => piep(440, 0.9),
    // Der Schlusston klingt noch aus.
    close: () => void setTimeout(() => void ctx.close(), 1000),
  }
}
