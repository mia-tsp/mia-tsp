import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mia TSP — Organiza tus tareas y planifica tu agenda",
  description: "Organiza tus tareas, sincroniza tus conjuntos y planifica tu agenda en un solo lugar.",
  applicationName: "Mia TSP",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c1211",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
