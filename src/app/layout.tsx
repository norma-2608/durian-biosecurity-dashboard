import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Durian Biosecurity Dashboard",
  description:
    "Capstone MVP: climate-adjusted Phytophthora risk for durian pilot areas in Malaysia, shown with demonstration data.",
  // Plain green dot as the tab icon, inline so no icon file is needed.
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='8' cy='8' r='7' fill='%231b4327'/%3E%3C/svg%3E",
  },
};

// The header is rendered by each page, not here (ARCHITECTURE §4.4, AD-12).
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-stone-50 font-sans text-stone-900 antialiased">
        {children}
      </body>
    </html>
  );
}
