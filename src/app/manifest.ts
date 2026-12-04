import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Mia TSP",
    short_name: "Mia TSP",
    description: "Organiza tus tareas, sincroniza tus conjuntos y planifica tu agenda.",
    start_url: "/",
    display: "standalone",
    background_color: "#120e1a",
    theme_color: "#120e1a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
