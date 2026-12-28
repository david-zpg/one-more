import { encode } from "uqr"

/** Entsteht auf dem Handy, der Link geht dafür an niemanden. Immer dunkel auf weiß, sonst lesen ihn manche Kameras nicht. */
export function QrCode({ text, name }: { text: string; name: string }) {
  const { data, size } = encode(text, { ecc: "M", border: 4 })
  const pfad = data.flatMap((zeile, y) => zeile.map((an, x) => (an ? `M${x} ${y}h1v1h-1z` : ""))).join("")
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={name} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={pfad} fill="#020f1f" />
    </svg>
  )
}
