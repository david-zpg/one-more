function beiRueckkehr(cb: () => void): () => void {
  const pruefen = () => {
    if (!document.hidden) cb()
  }
  document.addEventListener("visibilitychange", pruefen)
  return () => document.removeEventListener("visibilitychange", pruefen)
}

/** Handys halten das Kamerabild im Hintergrund an; bei der Rückkehr geht es damit weiter. */
export function weiterNachPause(video: HTMLVideoElement): () => void {
  return beiRueckkehr(() => {
    if (video.paused) void video.play().catch(() => {})
  })
}

/** Verhindert, dass der Bildschirm beim Zählen ausgeht. Ohne Unterstützung wirkungslos. */
export async function haltWach(): Promise<() => void> {
  if (!("wakeLock" in navigator)) return () => {}
  let sperre: WakeLockSentinel | null = null
  let beendet = false
  const anfordern = async () => {
    try {
      const neu = await navigator.wakeLock.request("screen")
      if (beendet) void neu.release()
      else sperre = neu
    } catch {
      // z. B. Energiesparmodus: Zählen geht trotzdem.
    }
  }
  await anfordern()
  // Der Browser hebt die Sperre im Hintergrund auf.
  const abmelden = beiRueckkehr(() => void anfordern())
  return () => {
    beendet = true
    abmelden()
    void sperre?.release()
  }
}
