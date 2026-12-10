import Link from 'next/link';
import { EMAIL, GITHUB, LINKEDIN, RESUME_PDF } from '@/data/site';
import { PROJECTS } from '@/data/projects';

export default function Footer() {
  return (
    <footer className="plate mt-auto">
      <div className="wrap py-14 grid-12 gap-y-10">
        <div className="col-span-12 md:col-span-5">
          <p className="font-serif text-2xl tracking-tight">Manan Garg</p>
          <p className="t-small text-plate-ink-2 mt-2 max-w-sm">
            Robotics and autonomy software. Every result on this site is labelled with where it was shown: simulation, recorded data or
            SITL. Nothing here has flown on a real aircraft yet.
          </p>
        </div>
        <nav aria-label="Projects" className="col-span-6 md:col-span-3">
          <p className="t-label mb-3">Work</p>
          <ul className="space-y-2 t-small">
            {PROJECTS.map((p) => (
              <li key={p.slug}>
                <Link href={`/work/${p.slug}`} className="link-quiet link">
                  {p.title}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/notes" className="link-quiet link">
                Engineering notes
              </Link>
            </li>
          </ul>
        </nav>
        <div className="col-span-6 md:col-span-4">
          <p className="t-label mb-3">Elsewhere</p>
          <ul className="space-y-2 t-small">
            <li>
              <a className="link-quiet link break-all" href={`mailto:${EMAIL}`}>
                {EMAIL.toLowerCase()}
              </a>
            </li>
            <li>
              <a className="link-quiet link" href={GITHUB} rel="me noopener" target="_blank">
                GitHub
              </a>
            </li>
            <li>
              <a className="link-quiet link" href={LINKEDIN} rel="me noopener" target="_blank">
                LinkedIn
              </a>
            </li>
            <li>
              <a className="link-quiet link" href={RESUME_PDF} target="_blank" rel="noopener">
                Resume (PDF)
              </a>
            </li>
          </ul>
        </div>
        <p className="col-span-12 t-data text-plate-ink-2 border-t border-plate-rule pt-6">
          © 2026 Manan Garg · Set in Fraunces, Inter and IBM Plex Mono
        </p>
      </div>
    </footer>
  );
}
