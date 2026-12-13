import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TolcLab — Learning Ecosystem",
  description: "Il tuo spazio digitale per organizzare, comprendere e migliorare il tuo apprendimento.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
