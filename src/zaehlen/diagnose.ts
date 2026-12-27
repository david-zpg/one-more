/** Testwerkzeug, nur im Entwicklungsserver: meldet Zustand und Fehler an den eigenen PC. */
export function starteDiagnose(video: HTMLVideoElement, lage: () => unknown): () => void {
  const start = performance.now()
  const melde = (art: string, mehr: unknown = null) =>
    void fetch(`${import.meta.env.BASE_URL}__diagnose`, {
      method: "POST",
      body: JSON.stringify({
        art,
        s: Math.round((performance.now() - start) / 100) / 10,
        mehr,
        lage: lage(),
        video: {
          paused: video.paused,
          ready: video.readyState,
          zeit: video.currentTime,
          b: video.videoWidth,
          h: video.videoHeight,
          spur: (video.srcObject as MediaStream | null)?.getVideoTracks()[0]?.readyState,
          stumm: (video.srcObject as MediaStream | null)?.getVideoTracks()[0]?.muted,
        },
        versteckt: document.hidden,
      }).slice(0, 7900),
    }).catch(() => {})

  melde("start", { browser: navigator.userAgent, rvfc: "requestVideoFrameCallback" in video })
  const takt = setInterval(() => melde("takt"), 2000)
  const fehler = (e: ErrorEvent) => melde("fehler", `${e.message} @ ${e.filename}:${e.lineno}`)
  const abgelehnt = (e: PromiseRejectionEvent) => melde("abgelehnt", String(e.reason))
  const pause = () => melde("pause")
  window.addEventListener("error", fehler)
  window.addEventListener("unhandledrejection", abgelehnt)
  video.addEventListener("pause", pause)
  return () => {
    melde("ende")
    clearInterval(takt)
    window.removeEventListener("error", fehler)
    window.removeEventListener("unhandledrejection", abgelehnt)
    video.removeEventListener("pause", pause)
  }
}
