import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NagarLens AI - Urban Infrastructure Monitoring Platform',
  description: 'AI-powered urban infrastructure monitoring with real-time detection, risk prediction, and analytics',
  keywords: ['urban infrastructure', 'AI monitoring', 'computer vision', 'smart city', 'pothole detection', 'risk prediction'],
  authors: [{ name: 'NagarLens AI Team' }],
  creator: 'NagarLens AI',
  publisher: 'NagarLens AI',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'http://localhost:3000',
    title: 'NagarLens AI - Urban Infrastructure Monitoring Platform',
    description: 'AI-powered urban infrastructure monitoring with real-time detection, risk prediction, and analytics',
    siteName: 'NagarLens AI',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NagarLens AI',
    description: 'AI-powered urban infrastructure monitoring platform',
  },
  verification: {
    other: {
      'theme-color': '#245C48',
    },
  },
};

export const viewport: Viewport = {
  themeColor: '#245C48',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen bg-background text-text font-body antialiased">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}