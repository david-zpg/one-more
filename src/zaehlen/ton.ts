export type Ton = { rep: () => void; close: () => void }

/** Im Tipp auf „Start“ aufrufen, sonst bleibt das iPhone stumm. */
export function erstelleTon(): Ton {
  const ctx = new AudioContext()
  void ctx.resume()
  return {
    rep: () => {
      if (ctx.state !== "running") void ctx.resume()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.4, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18)
      osc.connect(gain).connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.18)
    },
    close: () => void ctx.close(),
  }
}
