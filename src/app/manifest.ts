import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DevSpeak — Technical English for Software Engineers",
    short_name: "DevSpeak",
    description:
      "CEFR-adaptive (A1–C2) technical English simulator, Connected Speech ear lab, FSRS-4.5 Error Vault, and non-compensatory certification.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#09090b",
    theme_color: "#09090b",
    categories: ["education", "productivity", "developer tools"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "2-Minute FSRS Rescue",
        short_name: "2m Rescue",
        description: "Review due Error Vault patterns quickly",
        url: "/vault",
      },
      {
        name: "Prep Real Standup / Interview",
        short_name: "Simulator",
        description: "Practice with your real commits or job description",
        url: "/simulator",
      },
      {
        name: "Connected Speech Lab",
        short_name: "Listening",
        description: "Decode rapid engineering audio calls",
        url: "/listening",
      },
    ],
  };
}
