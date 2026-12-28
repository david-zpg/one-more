export type Ton = { rep: () => void; ende: () => void; close: () => void }

/** Im Tipp auf „Start“ aufrufen, sonst bleibt das iPhone stumm. */
export function erstelleTon(): Ton {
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
  return {
    rep: () => piep(880, 0.18),
    ende: () => piep(440, 0.9),
    // Der Schlusston klingt noch aus.
    close: () => void setTimeout(() => void ctx.close(), 1000),
  }
}
