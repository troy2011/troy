import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "タロットキングダム",
  description: "海賊タロット78枚で遊ぶ3〜4人のカードゲーム。友人とのオンライン対戦とレートに合わせたCPU対戦。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="antialiased">{children}</body>
    </html>
  );
}
