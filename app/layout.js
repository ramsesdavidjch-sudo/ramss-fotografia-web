import "./globals.css";
import { SpeedInsights } from "@vercel/speed-insights/next";

export const metadata = {
  metadataBase: new URL("https://ramss-fotografia-web.vercel.app"),
  title: {
    default: "Ramss Fotografía | Fotografía con intención",
    template: "%s | Ramss Fotografía",
  },
  description: "Ramss Fotografía: retratos, eventos, fotografía editorial y contenido visual para marcas y proyectos.",
  applicationName: "Ramss Fotografía",
  openGraph: {
    type: "website",
    locale: "es_VE",
    siteName: "Ramss Fotografía",
    title: "Ramss Fotografía | Fotografía con intención",
    description: "Retratos, eventos, fotografía editorial y contenido visual para marcas y proyectos.",
    url: "https://ramss-fotografia-web.vercel.app",
  },
  twitter: {
    card: "summary_large_image",
    title: "Ramss Fotografía | Fotografía con intención",
    description: "Retratos, eventos, fotografía editorial y contenido visual para marcas y proyectos.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        {children}
        <SpeedInsights />
      </body>
    </html>
  );
}
