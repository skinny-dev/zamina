import { createRoot } from "react-dom/client";
import { serve } from "./server";
import "@/studio/styles.css";

serve();
const { App } = await import("@/studio/App");
createRoot(document.getElementById("root")!).render(<App />);
