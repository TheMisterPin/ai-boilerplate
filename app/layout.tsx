import { Geist } from "next/font/google";
import { product } from "@/lib/config";
import "./globals.css";
const geist = Geist({ subsets: ["latin"], variable: "--geist" });
export const metadata = {
  title: product.name + " | Support workspace",
  description: product.description,
  icons: { icon: product.logo },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: product.accent,
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geist.variable} bg-background`}
      style={
        {
          "--brand": product.accent,
          "--night": product.darkAccent,
        } as React.CSSProperties
      }
    >
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
