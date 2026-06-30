import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BeachFlag",
  description:
    "Plataforma colaborativa para consultar e reportar bandeiras nas praias portuguesas."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT">
      <body>{children}</body>
    </html>
  );
}
