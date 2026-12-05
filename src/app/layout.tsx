import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The AI Learning Companion — Teach, Don't Tell",
  description:
    "Concept-grounded Binary Search AI tutor that guides learners through progressive hints and Socratic questioning.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans">
        {children}
      </body>
    </html>
  );
}
