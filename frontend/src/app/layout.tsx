import type { Metadata } from "next";
import { Plus_Jakarta_Sans, DM_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { OfflineBanner } from "@/components/OfflineBanner";
import "./globals.css";

// Design System fonts — per design-system.md Section 2
const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "TaskFlow — Quản lý Task cho Team",
  description: "Nền tảng quản lý công việc nhẹ hơn Jira, chắc hơn Trello. Assign, track và report công việc trong một giao diện duy nhất.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${plusJakarta.variable} ${dmSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <OfflineBanner />
        {children}
        {/* Toast — Sonner per design-system.md 5.4 */}
        <Toaster
          position="bottom-right"
          duration={4000}
          toastOptions={{
            classNames: {
              toast: "font-sans",
            }
          }}
        />
      </body>
    </html>
  );
}
