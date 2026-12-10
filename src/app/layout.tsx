import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignalDesk India | Signal in the Noise",
  description: "An anonymized, educational market research and paper simulation dashboard.",
};

/** Provides document metadata, global styles, and the English document shell. */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
