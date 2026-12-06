import type { Metadata } from "next";
import { Providers } from "@/layout/Providers";
import "@/assets/styles/globals.css";

export const metadata: Metadata = {
    title: "OpenProbe",
    description:
        "Standardized, automated, reproducible AI model evaluation workspace: score maps, eval tasks, model registry, and datasets.",
    icons: {
        icon: "/favicon.ico",
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className="antialiased" suppressHydrationWarning>
            <body className="min-h-screen theme-transition" style={{ background: "var(--bg)", color: "var(--fg)" }}>
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
