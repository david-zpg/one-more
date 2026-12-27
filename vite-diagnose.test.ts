import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, expect, it } from "vitest"
import { empfangeDiagnose } from "./vite-aufnahme"

const ordner = mkdtempSync(join(tmpdir(), "diagnose-"))
const server = createServer(empfangeDiagnose(ordner))
afterAll(() => {
  server.close()
  rmSync(ordner, { recursive: true })
})

it("hängt jede Meldung als eine Zeile an und lehnt zu Großes ab", async () => {
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  const sende = (body: string) => fetch(url, { method: "POST", body }).then((r) => r.status)
  expect(await sende("x".repeat(9000))).toBe(413)
  expect(existsSync(join(ordner, "diagnose.log"))).toBe(false)
  expect(await sende('{"a":1}')).toBe(204)
  expect(await sende("b\nc")).toBe(204)
  const zeilen = readFileSync(join(ordner, "diagnose.log"), "utf8").trimEnd().split("\n")
  expect(zeilen).toHaveLength(2)
  expect(zeilen[0]).toContain('{"a":1}')
})
