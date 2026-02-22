import type { Metadata } from "next";
import { Sora, Spline_Sans } from "next/font/google";
import "../styles/globals.css";
import { AuthProvider } from "./components/AuthProvider";

const sora = Sora({ subsets: ["latin"], variable: "--font-display" });
const spline = Spline_Sans({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "ATS Resume Tailor",
  description: "Tailor ATS-friendly resumes with fast previews and secure downloads.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sora.variable} ${spline.variable}`}>
      <body className="font-sans">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
