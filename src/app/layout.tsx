import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";
import { HRAuthProvider } from "@/context/HRAuthContext";

export const metadata: Metadata = {
  title: "Mbison HR & Attendance — Biometrics & Payroll",
  description:
    "Mbison Technologies — Workforce attendance, 5 biometric modes, leave, and payroll",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Mbison HR",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    title: "Mbison HR & Attendance",
    description: "Workforce attendance, biometrics, leave & payroll",
    images: [{ url: "/icons/og-image.png", width: 600, height: 315 }],
  },
};

export const viewport: Viewport = {
  themeColor: "#49B9DF",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <HRAuthProvider>{children}</HRAuthProvider>
      </body>
    </html>
  );
}