import { createRoot } from "react-dom/client";
import "./styles.css";
import "leaflet/dist/leaflet.css";
import "./leaflet.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
