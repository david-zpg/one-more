import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, expect, it } from "vitest"
import { empfangeAufnahme } from "./vite-aufnahme"

const ordner = mkdtempSync(join(tmpdir(), "aufnahme-"))
const server = createServer(empfangeAufnahme(ordner, 1000))
let url = ""
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
})
afterAll(() => {
  server.close()
  rmSync(ordner, { recursive: true })
})
const sende = (body: string) => fetch(url, { method: "POST", body }).then((r) => r.status)

it("lehnt Unsinn, zu Großes und andere Methoden ab, ohne etwas zu speichern", async () => {
  expect(await sende("kein json")).toBe(400)
  expect(await sende('{"echt":1}')).toBe(400)
  expect(await sende("x".repeat(2000))).toBe(413)
  expect((await fetch(url)).status).toBe(405)
  expect(readdirSync(ordner)).toEqual([])
})
it("speichert eine gültige Aufnahme", async () => {
  const a = { echt: 0, art: "kein-liegestuetz", notiz: "Test", frames: [{ t: 0, landmarks: [] }] }
  expect(await sende(JSON.stringify(a))).toBe(204)
  const [datei] = readdirSync(ordner)
  expect(datei).toMatch(/^[\dTZ-]+\.json$/)
  expect(JSON.parse(readFileSync(join(ordner, datei), "utf8"))).toEqual(a)
})
