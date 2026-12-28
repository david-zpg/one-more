import { createRoot } from "react-dom/client"
import { App } from "./challenge/app"
import { starteFarbe } from "./challenge/farbe"
import "./style.css"

starteFarbe()

createRoot(document.getElementById("root")!).render(<App />)
