import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mbison HR & Attendance",
    short_name: "Mbison HR",
    description:
      "Workforce attendance, biometric devices, leave, and payroll PWA",
    start_url: "/",
    display: "standalone",
    background_color: "#10243B",
    theme_color: "#49B9DF",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/logo.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}