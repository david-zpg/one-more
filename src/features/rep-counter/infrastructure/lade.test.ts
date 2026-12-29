import { expect, it, vi } from "vitest"
import { lade } from "./lade"

const antwort = (...stuecke: number[]) =>
  new Response(new ReadableStream({ start(c) { stuecke.forEach((n) => c.enqueue(new Uint8Array(n).fill(n))); c.close() } }))

it("lädt alle Dateien und meldet, wie weit es ist", async () => {
  const anteile: number[] = []
  const holen = vi.fn((u: string) => Promise.resolve(u === "a" ? antwort(10, 20) : antwort(10)))
  const [a, b] = await lade([["a", 30], ["b", 10]], (x) => anteile.push(x), holen)
  expect(a).toHaveLength(30)
  expect([a[0], a[29]]).toEqual([10, 20])
  expect(b).toHaveLength(10)
  expect(anteile).toEqual([...anteile].sort((x, y) => x - y))
  expect(anteile.at(-1)).toBe(1)
})
it("bleibt bei höchstens 1, wenn eine Datei größer ist als gedacht", async () => {
  const anteile: number[] = []
  await lade([["a", 5]], (x) => anteile.push(x), () => Promise.resolve(antwort(10)))
  expect(Math.max(...anteile)).toBe(1)
})
it("bricht ab, wenn eine Datei fehlt", async () => {
  await expect(lade([["a", 5]], () => {}, () => Promise.resolve(new Response("", { status: 404 })))).rejects.toThrow("Laden")
})
