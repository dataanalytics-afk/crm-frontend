import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Montserrat } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import { ToastProvider } from "@/lib/toast";
import { themeScript } from "@/lib/theme";
import "./globals.css";

const uiFont = Inter({ variable: "--font-ui", subsets: ["latin"], display: "swap" });
const displayFont = Montserrat({ variable: "--font-display", subsets: ["latin"], weight: ["600", "700"], display: "swap" });
const codeFont = JetBrains_Mono({ variable: "--font-code", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Oltimo CRM",
  description: "Field operations, sales pipeline, attendance and expenses.",
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6f8fb" }, { media: "(prefers-color-scheme: dark)", color: "#0b141e" }],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${uiFont.variable} ${displayFont.variable} ${codeFont.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
