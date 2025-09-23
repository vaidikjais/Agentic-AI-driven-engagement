import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "TVS Credit Agentic Ticketing & Resolution Demo",
  description:
    "AI-powered ticketing and resolution. Multilingual, inclusive, and proactive.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-tvs-dark text-tvs-main`}
      >
        {children}
      </body>
    </html>
  );
}
