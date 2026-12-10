'use client';
import { usePathname } from 'next/navigation';

/** Hides the site's own header and footer on the immersive prototype, which brings its own. */
export default function ChromeGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/v4')) return null;
  return <>{children}</>;
}
