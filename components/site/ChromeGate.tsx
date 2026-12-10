'use client';
import { usePathname } from 'next/navigation';

/** Hides the site's own header and footer on the home page, whose immersive layout brings its own. */
export default function ChromeGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/') return null;
  return <>{children}</>;
}
