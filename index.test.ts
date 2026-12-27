import { readFileSync } from "node:fs"
import { expect, it } from "vitest"

// MediaPipe meldet sonst jede Nutzung an odml.pa.googleapis.com.
it("lässt nur Verbindungen zur eigenen Adresse zu", () =>
  expect(readFileSync("index.html", "utf8")).toMatch(
    /http-equiv="Content-Security-Policy"\s+content="connect-src 'self'"/
  ))
