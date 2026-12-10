import type { Metadata } from 'next';
import Link from 'next/link';
import localFont from 'next/font/local';
import Experience, { ThreeToggle } from '@/components/v4/Experience';
import { DRONECORE, EUROC, DEPTH } from '@/data/facts';
import { PROJECTS } from '@/data/projects';
import { AVAILABILITY, EMAIL, GITHUB, LINKEDIN, RESUME_PDF } from '@/data/site';
import { MISSION, PAD_FIRST, PAD_NEXT } from '@/components/v4/mission';
import './v4.css';

const manrope = localFont({
  src: '../fonts/manrope-var.woff2',
  variable: '--font-manrope',
  weight: '200 800',
  display: 'swap',
  adjustFontFallback: 'Arial',
});

export const metadata: Metadata = {
  title: 'Prototype: Autonomous Worlds',
  description: 'Prototype of an immersive homepage. The current site is at /.',
  robots: { index: false, follow: false },
};

const dronecore = PROJECTS[0];
const prov = MISSION.provenance;
const eurocLo = Math.min(...EUROC.map((e) => e.ate_rmse_m)).toFixed(3);
const eurocHi = Math.max(...EUROC.map((e) => e.ate_rmse_m)).toFixed(3);

const MORE = [
  {
    n: '02',
    slug: 'gnss-denied-navigation',
    title: 'Navigation without GNSS',
    line: 'dronecore’s onboard navigator: a stereo-inertial filter with an integrity guard.',
    result: `EuRoC trajectory error ${eurocLo}–${eurocHi} m RMSE on recorded data.`,
  },
  {
    n: '03',
    slug: 'cadastraai',
    title: 'CadastraAI',
    line: 'Drone orthoimagery to buildings, land use and parcels, reviewed in a web workbench. I built the workbench; the models are the team’s.',
    result: 'Smart India Hackathon 2026, college round: Rank 1 (Team ELAVI).',
  },
  {
    n: '04',
    slug: 'depth-wizard',
    title: 'Depth Wizard',
    line: 'Above-ground height from a single satellite image, built with one teammate.',
    result: `MAE ${DEPTH.headline.mae} m on the GAMUS test split (2,861 tiles).`,
  },
];

export default function V4() {
  return (
    <div className={`v4 ${manrope.variable}`}>
      <header className="v4-bar">
        <Link href="/v4" className="v4-mark">
          Manan Garg
        </Link>
        <nav aria-label="Primary" className="v4-nav">
          <a href="#work">Work</a>
          <a href={RESUME_PDF}>Résumé</a>
          <a href="#contact">Contact</a>
          <ThreeToggle />
        </nav>
      </header>

      <Experience />
      <div className="v4-scrim" aria-hidden />

      <section data-chapter="hero" className="v4-hero" aria-labelledby="v4-name">
        <div className="v4-hero-text">
          <p className="v4-kicker">Robotics and autonomy software</p>
          <h1 id="v4-name" className="v4-display">
            Manan Garg
          </h1>
          <p className="v4-lede">
            I build onboard autonomy for small aircraft: navigation, health monitoring and the decisions a multirotor makes when
            something goes wrong. Tested against unmodified PX4 and ArduPilot firmware in software-in-the-loop; not yet flown.
          </p>
          <p className="v4-links">
            <a href="#work" className="v4-btn">
              Selected work
            </a>
            <a href={RESUME_PDF} className="v4-link">
              Résumé (PDF)
            </a>
            <a href={`mailto:${EMAIL}`} className="v4-link">
              Email
            </a>
          </p>
        </div>
        <p className="v4-cue">Scroll to follow one recorded mission</p>
      </section>

      <section data-chapter="dronecore" id="dronecore" className="v4-flight" aria-labelledby="v4-dc">
        <div className="v4-sticky">
          <div className="v4-panel">
            <p className="v4-count">01 / 04</p>
            <h2 id="v4-dc" className="v4-h2">
              dronecore
            </h2>
            <p className="v4-line">{dronecore.line}</p>
            <p className="v4-result">
              {DRONECORE.sitlDemos.value} SITL demonstrations passed <span>({DRONECORE.sitlDemos.detail})</span>
            </p>
            <Link href="/work/dronecore" className="v4-link v4-arrow">
              Case study and mission viewer
            </Link>
            <p className="v4-readout" aria-hidden>
              <span id="v4-clock">T+000 s</span>
              <span>
                alt <span id="v4-alt">0.0 m</span>
              </span>
              <span>
                state <span id="v4-mode">PREFLIGHT</span>
              </span>
            </p>
            <p className="v4-caption">
              Recorded run: ArduCopter {MISSION.firmware} in SITL, pad {PAD_FIRST} is blocked and dronecore diverts to {PAD_NEXT}{' '}
              (run {MISSION.run}, commit {prov.commit}). The copper line is the simulator’s truth. The aircraft is an illustrative
              model, and the hills are decoration: the simulated ground was flat.
            </p>
          </div>
        </div>
      </section>

      <section data-chapter="close" id="work" className="v4-close" aria-labelledby="v4-more">
        <div className="v4-close-inner">
          <h2 id="v4-more" className="v4-h3">
            More work
          </h2>
          <ol className="v4-list">
            {MORE.map((p) => (
              <li key={p.slug}>
                <span className="v4-count">{p.n}</span>
                <div>
                  <h3>
                    <Link href={`/work/${p.slug}`}>{p.title}</Link>
                  </h3>
                  <p>{p.line}</p>
                  <p className="v4-result-sm">{p.result}</p>
                </div>
              </li>
            ))}
          </ol>

          <div id="contact" className="v4-contact">
            <h2 className="v4-h3">Contact</h2>
            <p>{AVAILABILITY}</p>
            <p className="v4-links">
              <a href={`mailto:${EMAIL}`} className="v4-btn">
                {EMAIL}
              </a>
              <a href={GITHUB} className="v4-link">
                GitHub
              </a>
              <a href={LINKEDIN} className="v4-link">
                LinkedIn
              </a>
              <a href={RESUME_PDF} className="v4-link">
                Résumé (PDF)
              </a>
            </p>
          </div>
          <p className="v4-foot">
            Prototype for review. The current site is at <Link href="/">the home page</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
