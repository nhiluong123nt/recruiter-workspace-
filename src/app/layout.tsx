import type { Metadata, Viewport } from "next";
import "./globals.css";
import { WorkspaceProvider } from "@/lib/store";
import { AppShell } from "@/components/AppShell";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#F7F8FA",
};

export const metadata: Metadata = {
  title: "RecruitApp — AI Recruiter Workspace",
  description:
    "Không gian quản lý tuyển dụng cá nhân: Kho JD kiểu Google Docs, AI Viết bài MXH, Poster Studio, Kho CV & Lịch phỏng vấn.",
  appleWebApp: {
    capable: true,
    title: "RecruitApp",
    statusBarStyle: "default",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <WorkspaceProvider>
          <AppShell>{children}</AppShell>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
