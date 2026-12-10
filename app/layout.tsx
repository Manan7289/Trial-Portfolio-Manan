import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import Nav from '@/components/site/Nav';
import Footer from '@/components/site/Footer';
import RevealObserver from '@/components/site/RevealObserver';
import Providers from '@/components/Providers';
import { GITHUB, LINKEDIN, SITE_URL } from '@/data/site';

// Self-hosted variable fonts with metric-matched fallbacks: no layout shift when they arrive.
const fraunces = localFont({
  src: './fonts/fraunces-opsz.woff2',
  variable: '--font-fraunces',
  weight: '100 900',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
});
const inter = localFont({
  src: './fonts/inter-wght.woff2',
  variable: '--font-inter',
  weight: '100 900',
  display: 'swap',
  adjustFontFallback: 'Arial',
});
const plexMono = localFont({
  src: [
    { path: './fonts/plex-mono-400.woff2', weight: '400' },
    { path: './fonts/plex-mono-500.woff2', weight: '500' },
  ],
  variable: '--font-plex-mono',
  display: 'swap',
  adjustFontFallback: false,
  preload: false,
});

const description =
  'Manan Garg writes robotics and autonomy software: dronecore, onboard navigation, health monitoring and mission decisions for multirotors, validated against PX4 and ArduPilot in software-in-the-loop; plus computer vision on drone and satellite imagery.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Manan Garg · Robotics & autonomy software',
    template: '%s · Manan Garg',
  },
  description,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Manan Garg',
    title: 'Manan Garg · Robotics & autonomy software',
    description,
    locale: 'en_GB',
  },
  twitter: { card: 'summary_large_image' },
  authors: [{ name: 'Manan Garg', url: SITE_URL }],
};

export const viewport: Viewport = {
  themeColor: '#f1efe7',
  colorScheme: 'light',
};

const person = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Manan Garg',
  url: SITE_URL,
  jobTitle: 'Computer science student, robotics and autonomy software',
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'Bennett University' },
  sameAs: [GITHUB, LINKEDIN],
  knowsAbout: ['UAV autonomy', 'State estimation', 'Sensor fusion', 'MAVLink', 'PX4', 'ArduPilot', 'Computer vision'],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${fraunces.variable} ${inter.variable} ${plexMono.variable}`}>
      <head>
        {/* Marks that scripts run, before first paint, so scroll reveals can start hidden without a flash. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className="antialiased min-h-screen flex flex-col bg-paper text-ink">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:bg-ink focus:text-paper focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <Providers>
          <Nav />
          <main id="main" className="flex-grow pt-16">
            {children}
          </main>
          <Footer />
          <RevealObserver />
        </Providers>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }} />
      </body>
    </html>
  );
}
