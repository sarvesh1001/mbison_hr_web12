import React from "react";
import { PlatformAuthProvider } from "../../context/PlatformAuthContext";

export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PlatformAuthProvider>{children}</PlatformAuthProvider>;
}