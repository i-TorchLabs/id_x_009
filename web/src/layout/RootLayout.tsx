import type { Metadata, Viewport } from "next";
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

/** 禁止移动端自动放大，保证各分辨率布局一致 */
export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 5,
    viewportFit: "cover",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className="antialiased" suppressHydrationWarning>
            <body
                className="theme-transition"
                style={{
                    background: "var(--bg)",
                    color: "var(--fg)",
                    minHeight: "100dvh",
                    width: "100%",
                    maxWidth: "100%",
                }}
            >
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
