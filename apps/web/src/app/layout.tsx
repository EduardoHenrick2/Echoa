import type { Metadata } from "next";
import "./globals.css";
import "./progress.css";
import "./account.css";

export const metadata: Metadata = {
  title: "Echoa — sua jornada no inglês",
  description: "Aprenda inglês com uma jornada feita para você.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
