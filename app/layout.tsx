import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "塔塔桌面机甲萌宠",
  description: "黑黄赛博机甲风桌面陪伴养成小游戏",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
