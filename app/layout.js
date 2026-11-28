import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "NHL Live Scoreboard",
  description: "Live NHL scores, periods, scoring summaries, and highlights",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="light">
      <body className={`${inter.className} min-h-screen bg-neutral-100 text-neutral-900 antialiased overflow-x-hidden`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}