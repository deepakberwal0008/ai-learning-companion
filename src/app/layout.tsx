import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The AI Learning Companion — Teach, Don't Tell",
  description:
    "Concept-grounded Binary Search AI tutor that guides learners through progressive hints, Socratic questioning, and visual trace playback.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#060919] text-slate-100 font-sans selection:bg-cyan-500/30 selection:text-cyan-100">
        {children}
      </body>
    </html>
  );
}
