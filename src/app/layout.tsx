import type { Metadata } from "next";
import Link from "next/link";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { Logo } from "@/components/ui";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], weight: ["500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "ParkEase: Parking Slot Reservation",
  description: "Find a parking slot, reserve it for exactly the time you need, and never get double-booked.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col text-ink-900">
        <Navbar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">{children}</main>
        <footer className="asphalt mt-16">
          <div className="lane opacity-70" />
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <Link href="/" className="flex items-center gap-2.5 font-display text-lg font-bold text-white"><Logo />ParkEase</Link>
              <p className="mt-3 max-w-xs text-ink-400">Time-based parking reservations that can never overlap, enforced inside MongoDB transactions.</p>
            </div>
            <div>
              <p className="eyebrow mb-3 text-signal-400">Project</p>
              <p className="text-slate-300">Advanced Databases · BSCS-7B</p>
              <p className="text-ink-400">Bahria University, Islamabad</p>
            </div>
            <div>
              <p className="eyebrow mb-3 text-signal-400">Team</p>
              <p className="text-slate-300">Huzaifa Abbas <span className="text-ink-400">· 01-134232-076</span></p>
              <p className="text-slate-300">Ghulam Ibrahim <span className="text-ink-400">· 01-134232-055</span></p>
            </div>
          </div>
          <p className="border-t border-white/5 py-4 text-center font-mono text-[11px] tracking-wider text-ink-500">NEXT.JS · MONGODB ATLAS · VERCEL</p>
        </footer>
      </body>
    </html>
  );
}
