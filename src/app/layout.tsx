import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { PwaServiceWorker } from "@/components/PwaServiceWorker";
export const metadata: Metadata = { title: "IELTS THÙY MINH", description: "Ocean-blue IELTS preparation platform with Estimated IELTS-style Band practice, teacher review, analytics, and publish-gated content.", manifest: "/manifest.webmanifest", appleWebApp: { capable: true, title: "IELTS THÙY MINH", statusBarStyle: "default" } };
export const viewport: Viewport = { themeColor: "#0e7490", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="en"><body><PwaServiceWorker /><a className="skip-link" href="#main-content">Skip to main content</a><AppShell>{children}</AppShell></body></html>; }

