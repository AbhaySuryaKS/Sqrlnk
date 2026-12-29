import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import Navbar from "@/app/components/navbar";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Sqrlnk — Shorten links. Generate QR codes and Analytics.",
  description:
    "Full-stack URL shortener and dynamic QR code generator with custom slugs, link controls, and real click analytics.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background font-sans text-foreground">
        <ThemeProvider>
          <ToastProvider>
            <div className="flex min-h-screen flex-col md:flex-row">
              <Suspense
                fallback={
                  <header className="sticky top-0 z-40 h-16 w-full border-b border-border/70 bg-background/85 backdrop-blur-md md:hidden" />
                }
              >
                <Navbar />
              </Suspense>
              <div className="min-w-0 flex-1">{children}</div>
            </div>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
