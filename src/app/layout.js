import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "PoS Zia Mart | Sistem Kasir & Manajemen Toko",
  description: "Sistem Informasi Manajemen Toko dan Kasir (Point of Sale) Kedai Zia Mart",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#F5F6FA] text-[#131523] flex flex-col font-sans">
        {children}
      </body>
    </html>
  );
}
