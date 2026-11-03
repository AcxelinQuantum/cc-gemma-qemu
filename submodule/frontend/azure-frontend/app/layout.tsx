import AuthGate from "./components/AuthGate";
import "./globals.css";

export const metadata = {
  title: "Confidential Gemma",
  description: "Gemma 2B running inside a real AMD SEV-SNP enclave",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark">
      <body><AuthGate>{children}</AuthGate></body>
    </html>
  );
}
