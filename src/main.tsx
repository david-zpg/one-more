import { createRoot } from "react-dom/client"
import { ZaehlSeite } from "./zaehlen/zaehl-seite"
import "./style.css"

createRoot(document.getElementById("root")!).render(<ZaehlSeite />)
