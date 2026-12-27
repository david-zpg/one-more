import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import basicSsl from "@vitejs/plugin-basic-ssl"
import { aufnahmePlugin } from "./vite-aufnahme"

export default defineConfig(({ mode }) => ({
  base: "/liegestuetze/",
  // Modus „handy“: https im eigenen WLAN, sonst gibt das Handy die Kamera nicht frei.
  plugins: [react(), aufnahmePlugin(), mode === "handy" && basicSsl()],
}))
