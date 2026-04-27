import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GridPilot — energy-aware AI workload scheduler",
  description:
    "GridPilot is a Fluxera prototype that simulates how data centers can shift flexible AI workloads into lower-cost, lower-carbon grid windows while preserving SLA deadlines.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg text-gray-100">{children}</body>
    </html>
  );
}
