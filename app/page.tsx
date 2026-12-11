import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import localFont from 'next/font/local';
import Experience, { ViewOptions } from '@/components/v4/Experience';
import Rail from '@/components/v4/Rail';
import SkillHelix from '@/components/v4/SkillHelix';
import { RESUME_ONLY, SKILLS } from '@/data/skills';
import { CADASTRA, DRONECORE, EUROC, DEPTH } from '@/data/facts';
import { PROJECTS } from '@/data/projects';
import ResumeLink from '@/components/site/ResumeLink';
import { AVAILABILITY, EMAIL, GITHUB, LINKEDIN } from '@/data/site';
import { MISSION, PAD_FIRST, PAD_NEXT } from '@/components/v4/mission';
import { G_LANE, gnssText, layout, type Trial } from '@/components/v4/gnss';
import gnssRecord from '@/public/data/dronecore/gnss.json';
import './home.css';

const manrope = localFont({
  src: './fonts/manrope-var.woff2',
  variable: '--font-manrope',
  weight: '200 800',
  display: 'swap',
  adjustFontFallback: 'Arial',
});

// title, description and canonical come from the root layout
export const metadata: Metadata = {};

const dronecore = PROJECTS[0];
const prov = MISSION.provenance;
const eurocLo = Math.min(...EUROC.map((e) => e.ate_rmse_m)).toFixed(3);
const eurocHi = Math.max(...EUROC.map((e) => e.ate_rmse_m)).toFixed(3);

const gnss = PROJECTS.find((p) => p.slug === 'gnss-denied-navigation')!;
/** The GNSS chapter's diagram: doc 45 trial 1. Its text quotes only numbers read from that record. */
const leg = gnssRecord.sitl_leg_doc45;
const G = gnssText(layout(leg.trials[0] as unknown as Trial));
const cad = PROJECTS.find((p) => p.slug === 'cadastraai')!;
const depth = PROJECTS.find((p) => p.slug === 'depth-wizard')!;
const INDEX = [dronecore, gnss, cad, depth];
const TITLES = Object.fromEntries(PROJECTS.map((p) => [p.slug, p.title])) as Record<(typeof SKILLS)[number]['project'], string>;
/** In-page chapters, for the jump rail. */
const RAIL = [
  { id: 'dronecore', label: 'dronecore' },
  { id: 'gnss', label: 'Navigation without GNSS' },
  { id: 'cadastraai', label: 'CadastraAI' },
  { id: 'depth-wizard', label: 'Depth Wizard' },
  { id: 'about', label: 'About and contact' },
];

export default function Home() {
  return (
    <div className={`v4 ${manrope.variable}`}>
      {/* Decide 3D or still before the first paint (the hydrated gate confirms it), so the layout does not shift. */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{var m=localStorage.getItem('v4-motion');document.documentElement.dataset.v4Motion=(m==='reduced'||(m!=='full'&&matchMedia('(prefers-reduced-motion: reduce)').matches))?'reduced':'full';if(localStorage.getItem('v4-3d')!=='off'&&'WebGL2RenderingContext' in window)document.documentElement.dataset.v4='3d'}catch(e){}",
        }}
      />
      <header className="v4-bar">
        <Link href="/" className="v4-mark">
          Manan Garg
        </Link>
        <nav aria-label="Primary" className="v4-nav">
          <a href="#work">Work</a>
          <a href="#about" className="v4-nav-about">
            About
          </a>
          <ResumeLink>Résumé</ResumeLink>
          <a href="#contact">Contact</a>
          <ViewOptions />
        </nav>
      </header>

      <Experience gnssLabels={G.labels} />
      <div className="v4-scrim" aria-hidden />
      <Rail items={RAIL} />

      <section data-chapter="hero" className="v4-hero" aria-labelledby="v4-name">
        <div className="v4-hero-text">
          <p className="v4-kicker">Robotics and autonomy software</p>
          <h1 id="v4-name" className="v4-display">
            Manan Garg
          </h1>
          <p className="v4-lede">
            I build onboard autonomy for small aircraft: navigation, health monitoring and the decisions a multirotor
            makes when something goes wrong. Tested against unmodified PX4 and ArduPilot firmware in
            software-in-the-loop; not yet flown.
          </p>
          <p className="v4-links">
            <a href="#dronecore" className="v4-btn">
              Selected work
            </a>
            <ResumeLink className="v4-link">Résumé (PDF)</ResumeLink>
            <a href={`mailto:${EMAIL}`} className="v4-link">
              Email
            </a>
          </p>
          {/* every project one click away, without the scroll journey */}
          <nav id="work" className="v4-index" aria-label="Projects">
            <ol>
              {INDEX.map((p, i) => (
                <li key={p.slug}>
                  <span aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                  <Link href={`/work/${p.slug}`}>{p.title}</Link>
                </li>
              ))}
            </ol>
          </nav>
        </div>
        <p className="v4-cue">Scroll to follow one recorded mission, or open a project directly</p>
        {/* still version: a render of the same scene; the terrain is decoration */}
        <Image
          className="v4-poster"
          src="/v4/site-model.webp"
          alt="Render of the site: stepped hills on a stone base, the decorative setting for the recorded mission"
          width={1416}
          height={769}
        />
      </section>

      <section data-chapter="dronecore" id="dronecore" className="v4-flight" aria-labelledby="v4-dc">
        <div className="v4-sticky">
          <div className="v4-panel">
            <div className="v4-copy">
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
            </div>
            <div className="v4-scene-slot" aria-hidden />
            <p className="v4-caption">
              Recorded run: ArduCopter {MISSION.firmware} in SITL, pad {PAD_FIRST} is blocked and dronecore diverts to{' '}
              {PAD_NEXT} (run {MISSION.run}, commit {prov.commit}). The copper line is the simulator’s truth. The
              aircraft is an illustrative model, and the hills are decoration: the simulated ground was flat.
            </p>
          </div>
          <Image
            className="v4-poster"
            src="/v4/recorded-route.webp"
            alt={`The recorded route drawn over the decorative site: take-off, pad ${PAD_FIRST} blocked, landing at pad ${PAD_NEXT}`}
            width={1040}
            height={820}
          />
        </div>
      </section>

      <section data-chapter="gnss" id="gnss" className="v4-chapter v4-chapter-gnss" aria-labelledby="v4-gn">
        <div className="v4-sticky">
          <div className="v4-panel">
            <div className="v4-copy">
              <p className="v4-count">02 / 04</p>
              <h2 id="v4-gn" className="v4-h2">
                {gnss.title}
              </h2>
              <p className="v4-line">{gnss.line}</p>
              <p className="v4-result">
                A 1 km leg with GNSS off, in ArduCopter SITL: met its three limits in 2 of 2 trials{' '}
                <span>(worst navigation error {G.worstRecord} m)</span>
              </p>
              <p className="v4-result-2">
                EuRoC trajectory error {eurocLo}–{eurocHi} m RMSE <span>(recorded data, 3 sequences)</span>
              </p>
              <Link href={`/work/${gnss.slug}`} className="v4-link v4-arrow">
                Case study
              </Link>
              {/* The diagram's story, one step per stage of the scroll. Every step stays in the document for
                  screen readers and the still version; in 3D the current one is shown. */}
              <div id="v4-gnss-story" className="v4-story" data-step="1">
                <p className="v4-stepbar" aria-hidden>
                  {['The test', 'Route', 'Error', '3σ', 'Outcome'].map((t, i) => (
                    <span key={t}>
                      {i + 1} {t}
                    </span>
                  ))}
                </p>
                <ol aria-label="How to read the diagram, step by step">
                  <li>
                    <strong>The test.</strong> GNSS is switched off over home. In simulation, the aircraft flies{' '}
                    {leg.leg_m} m out and back along one line at {leg.alt_m} m, navigating by its downward camera:
                    how far the ground moves between frames, and occasional map fixes against a reference map.
                  </li>
                  <li>
                    <strong>The route.</strong> The black line is where the aircraft really was, from the simulator.
                    Out and back were flown on the same line; they are drawn as two lanes {2 * G_LANE} m apart so both
                    show. Arrows give the direction, ticks the distance from home.
                  </li>
                  <li>
                    <strong>The error.</strong> Copper is how far the onboard estimate was from the truth, every 5 s;
                    the ring is that distance now. The estimate lay somewhere on the ring: the record keeps the
                    distance, not the direction. With no map fix for about {G.gapS} s round the turn, it reached{' '}
                    {G.worst} m.
                  </li>
                  <li>
                    <strong>The 3σ.</strong> The pale band with dashed edges is the filter’s own 3σ: the error it
                    expected to stay within. A navigator that is wrong and knows it can still be used. Here the error
                    stayed inside the 3σ at every sample.
                  </li>
                  <li>
                    <strong>The outcome.</strong> Descending over home with no new map fixes, the 3σ kept growing. At
                    T+{G.request} s it passed the {G.margin} m margin and the guard asked to land; touchdown was{' '}
                    {G.touchdown} m from the start. The script fails any land request over home, so the evidence
                    matrix counts this leg 0/2.
                  </li>
                </ol>
              </div>
              <p className="v4-readout" aria-hidden>
                <span id="v4-g-clock">T+000 s</span>
                <span>
                  <span id="v4-g-dist">0 m</span> from home
                </span>
                <span>
                  error <span id="v4-g-err">0.0 m</span>
                </span>
                <span>
                  3σ <span id="v4-g-sig">0.0 m</span>
                </span>
              </p>
              <ul className="v4-legend" aria-label="Legend">
                <li>
                  <svg viewBox="0 0 28 12" aria-hidden>
                    <path d="M1 6H24" stroke="#1c2220" strokeWidth="2" />
                    <path d="M20 2.5 27 6l-7 3.5z" fill="#1c2220" />
                  </svg>
                  True route (simulator)
                </li>
                <li>
                  <svg viewBox="0 0 28 12" aria-hidden>
                    <rect x="1" y="3.5" width="26" height="5" fill="#b0623a" />
                  </svg>
                  Estimate’s error, as a half-width
                </li>
                <li>
                  <svg viewBox="0 0 28 12" aria-hidden>
                    <rect x="1" y="1.5" width="26" height="9" fill="#8fa38c" fillOpacity="0.45" />
                    <path d="M1 1.5H27M1 10.5H27" stroke="#4f6253" strokeWidth="1.2" strokeDasharray="3 2" />
                  </svg>
                  Filter’s 3σ, as a half-width
                </li>
                <li>
                  <svg viewBox="0 0 28 12" aria-hidden>
                    <path d="M1 6H27" stroke="#1c2220" strokeWidth="1" strokeOpacity="0.35" />
                    <path d="M10 2V10M15 2V10" stroke="#1c2220" strokeWidth="1.2" />
                  </svg>
                  Map fix accepted
                </li>
                <li>
                  <svg viewBox="0 0 28 12" aria-hidden>
                    <circle cx="14" cy="6" r="4.6" fill="none" stroke="#1c2220" strokeWidth="1.3" strokeDasharray="0.6 2" strokeLinecap="round" />
                  </svg>
                  {G.margin} m margin for the 3σ
                </li>
              </ul>
            </div>
            <div className="v4-scene-slot" aria-hidden />
            <p className="v4-caption">
              Trial 1 of doc 45 ({leg.autopilot}), drawn from its 5 s trace on the model’s plateau. Widths are at the
              route’s scale; T+ counts from GNSS off. The evidence matrix counts the leg 0/2 for its land request.
            </p>
          </div>
          <Image
            className="v4-poster"
            src="/v4/gnss-map.webp"
            alt={`The recorded GNSS-denied leg seen from above on the site model’s plateau, drawn as a hairpin: out from home, where GNSS was switched off, to the turn ${G.far} m out and back, with ticks every 100 m, the filter’s 3σ as a dashed band and the estimate’s error as a copper band, largest ${G.worst} m after about ${G.gapS} s with no map fix`}
            width={1040}
            height={694}
          />
        </div>
      </section>

      <section data-chapter="cadastraai" id="cadastraai" className="v4-chapter" aria-labelledby="v4-ca">
        <div className="v4-sticky">
          <div className="v4-panel">
            <div className="v4-copy">
              <p className="v4-count">03 / 04</p>
              <h2 id="v4-ca" className="v4-h2">
                {cad.title}
              </h2>
              <p className="v4-line">{cad.line} I built the workbench; the roof and parcel models are my teammates’.</p>
              <p className="v4-result">
                Inria building IoU {CADASTRA.inria.e1tta.toFixed(3)} → {CADASTRA.inria.e5tta.toFixed(3)}{' '}
                <span>
                  (my segmentation study, {CADASTRA.inria.tiles} held-out tiles, both with test-time augmentation and a
                  tuned threshold)
                </span>
              </p>
              <p className="v4-result-2">
                Smart India Hackathon 2026, college round: Rank 1 <span>(Team ELAVI)</span>
              </p>
              <Link href={`/work/${cad.slug}`} className="v4-link v4-arrow">
                Case study
              </Link>
            </div>
            <div className="v4-scene-slot" aria-hidden />
            <p className="v4-caption">
              The team’s workbench on drone orthoimagery of Singh Nagar, Vijayawada (OpenAerialMap, 2.9 cm): roofs, land
              cover, then parcels. The roof and parcel models are teammates’ work. The IoU above is from my study on the
              Inria benchmark, which is not Indian imagery; see the case study.
            </p>
          </div>
          <figure className="v4-still-fig" aria-hidden>
            <Image src="/work/cadastraai/workbench/buildings.webp" alt="" width={566} height={494} />
            <Image src="/work/cadastraai/workbench/parcels.webp" alt="" width={566} height={494} />
          </figure>
        </div>
      </section>

      <section data-chapter="depth" id="depth-wizard" className="v4-chapter" aria-labelledby="v4-dw">
        <div className="v4-sticky">
          <div className="v4-panel">
            <div className="v4-copy">
              <p className="v4-count">04 / 04</p>
              <h2 id="v4-dw" className="v4-h2">
                {depth.title}
              </h2>
              <p className="v4-new">A new sample, unrelated to the Vijayawada imagery: one GAMUS test tile from Philadelphia.</p>
              <p className="v4-line">{depth.line} Built with one teammate.</p>
              <p className="v4-result">
                MAE {DEPTH.headline.mae} m{' '}
                <span>
                  on the GAMUS test split (2,861 tiles; predicting 0 m everywhere scores {DEPTH.baselines[0].mae} m)
                </span>
              </p>
              <Link href={`/work/${depth.slug}`} className="v4-link v4-arrow">
                Case study
              </Link>
            </div>
            <div className="v4-scene-slot" aria-hidden />
            <p className="v4-caption">
              GAMUS test tile PHL_4529 (Philadelphia, 338 m across), on the plateau, draped on its heights: first the LiDAR truth, then
              the model’s prediction, from a later run (v4_gamus_only, test MAE 1.79 m). Heights are at true scale.
            </p>
          </div>
          <figure className="v4-still-fig" aria-hidden>
            <Image src="/work/depth-wizard/PHL_4529-rgb.webp" alt="" width={512} height={512} />
            <Image src="/work/depth-wizard/PHL_4529-pred.webp" alt="" width={512} height={512} />
          </figure>
        </div>
      </section>

      <section data-chapter="close" className="v4-close" aria-labelledby="v4-contact">
        <div className="v4-close-inner">
          <div id="about" className="v4-about">
            <h2 className="v4-h3">About</h2>
            <p>
              I’m a computer science student at Bennett University (B.Tech, 2024–2028), working on the software side of
              autonomous aircraft: estimation, mission logic and the checks that decide when a system should stop
              trusting itself. Most of my time goes into dronecore, which I designed and built on my own.
            </p>
          </div>
          <SkillHelix skills={SKILLS} titles={TITLES} also={RESUME_ONLY} />
          <div id="contact" className="v4-contact">
            <h2 id="v4-contact" className="v4-h3">
              Contact
            </h2>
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
              <ResumeLink className="v4-link">Résumé (PDF)</ResumeLink>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
