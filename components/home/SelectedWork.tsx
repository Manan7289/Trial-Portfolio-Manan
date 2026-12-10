import Image from 'next/image';
import Link from 'next/link';
import { ViewTransition } from 'react';
import gnss from '@/public/data/dronecore/gnss.json';
import { PROJECTS } from '@/data/projects';
import { CADASTRA, DEPTH, EUROC } from '@/data/facts';
import { area, line, scale } from '@/lib/charts';
import SectionTitle from '@/components/site/SectionTitle';

type Trial = { trace: number[][]; trace_fields: string[]; guard: [number, string][]; nav_err_max_m: number };

/** Error against its own reported 3σ along a recorded 1 km SITL leg with GNSS off. */
function IntegritySpark() {
  const trial = (gnss as unknown as { sitl_leg_doc45: { trials: Trial[] } }).sitl_leg_doc45.trials[0];
  const f = trial.trace_fields;
  const it = f.indexOf('t');
  const ie = f.indexOf('err_m');
  const is = f.indexOf('sigma3_m');
  const rows = trial.trace.filter((r) => r[is] != null);
  const t0 = rows[0][it];
  const t1 = rows[rows.length - 1][it];
  const ymax = 30;
  const x = scale(t0, t1, 0, 600);
  const y = scale(0, ymax, 200, 30);
  const sig = rows.map((r) => [x(r[it]), y(Math.min(ymax, r[is]))] as [number, number]);
  const err = rows.map((r) => [x(r[it]), y(Math.min(ymax, r[ie]))] as [number, number]);
  const landReq = trial.guard.find((g) => g[1].startsWith('LAND_REQUEST'));
  return (
    <svg viewBox="0 0 600 232" className="spark block w-full h-auto" role="img" aria-label={`Position error stayed below its reported three-sigma bound for the whole recorded leg; worst ${trial.nav_err_max_m.toFixed(1)} metres.`}>
      {[0, 10, 20, 30].map((v) => (
        <g key={v}>
          <line x1={0} x2={600} y1={y(v)} y2={y(v)} stroke={v ? 'var(--color-rule-soft)' : 'var(--color-rule)'} strokeWidth={1} />
          {v > 0 && (
            <text x={4} y={y(v) - 4} fontSize={11} className="chart-t" fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
              {v} m
            </text>
          )}
        </g>
      ))}
      <path d={area(sig, y(0))} fill="var(--color-sage)" opacity={0.18} />
      <path d={line(sig)} fill="none" stroke="var(--color-sage)" strokeWidth={1.5} />
      <path d={line(err)} pathLength={1} className="draw-path" fill="none" stroke="var(--color-accent)" strokeWidth={2} strokeLinejoin="round" />
      {landReq && (
        <g>
          <line x1={x(landReq[0])} x2={x(landReq[0])} y1={30} y2={200} stroke="var(--color-ink)" strokeDasharray="3 3" />
          <text x={x(landReq[0]) - 6} y={46} textAnchor="end" fontSize={11} className="chart-t" fill="var(--color-ink)" fontFamily="var(--font-mono)">
            LAND request
          </text>
        </g>
      )}
      <text x={596} y={226} textAnchor="end" fontSize={11} className="chart-t" fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
        {Math.round(t1 - t0)} s with GNSS off
      </text>
    </svg>
  );
}

function WorkbenchCrop({ src, label, big = false }: { src: string; label: string; big?: boolean }) {
  return (
    <div className="relative overflow-hidden bg-ink aspect-[566/494]">
      <Image
        src={`/work/cadastraai/workbench/${src}.webp`}
        alt=""
        fill
        sizes={big ? '(min-width: 768px) 30vw, 66vw' : '(min-width: 768px) 15vw, 33vw'}
        className="object-cover"
      />
      <span className="absolute left-1.5 bottom-1.5 t-data text-[10.5px] whitespace-nowrap bg-paper/90 px-1.5 py-0.5">{label}</span>
    </div>
  );
}

export default function SelectedWork() {
  const [, nav, cad, depth] = PROJECTS;
  return (
    <section aria-labelledby="selected-title">
      <div className="wrap pt-[clamp(5rem,10vw,8rem)] pb-[clamp(3rem,6vw,5rem)]">
        <SectionTitle id="selected-title" title="Selected work" />

        {/* 01 — navigation: a chart, because the work is a measurement */}
        <article className="grid-12 gap-y-8 py-10 border-t border-rule-soft group" aria-labelledby="p-nav">
          <div className="col-span-12 md:col-span-5">
            <p className="t-label">{nav.domain} · part of dronecore</p>
            <h3 id="p-nav" className="t-h2 mt-3">
              <Link href={`/work/${nav.slug}`} className="link-quiet link">
                {nav.title}
              </Link>
            </h3>
            <p className="t-body mt-4 text-ink">{nav.line}</p>
            <ul className="mt-6 t-small text-ink-2 space-y-1.5">
              <li>
                <span className="t-data text-ink">
                  {EUROC[2].ate_rmse_m.toFixed(2)}–{EUROC[1].ate_rmse_m.toFixed(2)} m
                </span>{' '}
                trajectory error on three recorded EuRoC sequences
              </li>
              <li>
                <span className="t-data text-ink">9 of 12</span> GNSS-denied conditions met in simulation; cold start, water and low altitude (9 of 10) missed
              </li>
            </ul>
            <Link href={`/work/${nav.slug}`} className="mt-6 inline-flex items-center gap-2 link">
              Read the research case study <span className="arrow" aria-hidden>→</span>
            </Link>
          </div>
          <figure className="col-span-12 md:col-span-7 md:pl-6">
            <IntegritySpark />
            <figcaption className="mt-2 t-small text-ink-2">
              <span className="text-ink">Fig. 3</span> Position error (orange) against the filter’s own 3σ (green) on a 1 km leg in ArduCopter
              SITL with GNSS off. A LAND request came when 3σ passed the 20 m margin over home.
            </figcaption>
          </figure>
        </article>

        {/* 02 — CadastraAI: the team's own output on a real Indian survey, not a benchmark tile */}
        <article className="grid-12 gap-y-8 py-10 border-t border-rule-soft" aria-labelledby="p-cad">
          <figure className="col-span-12 order-2 md:col-span-6 md:col-start-7">
            <Link href={`/work/${cad.slug}`} className="block focus-visible:outline-offset-4" data-reveal="wipe">
              <span className="sr-only">{cad.title} case study: </span>
              <ViewTransition name={`media-${cad.slug}`} share="morph" default="none">
                <div className="grid grid-cols-[2fr_1fr] gap-1.5 items-start">
                  <WorkbenchCrop src="parcels" label="266 parcels" big />
                  <div className="grid gap-1.5">
                    <WorkbenchCrop src="buildings" label="288 roofs" />
                    <WorkbenchCrop src="landcover" label="land cover" />
                  </div>
                </div>
              </ViewTransition>
            </Link>
            <figcaption className="mt-2 t-small text-ink-2">
              The team&apos;s workbench on a drone orthoimage of Singh Nagar, Vijayawada (OpenAerialMap, 2.9 cm), processed at 0.3 m: roofs,
              then land cover, then the parcels drawn from both.
            </figcaption>
          </figure>
          <div className="col-span-12 order-1 md:col-span-5">
            <p className="t-label">{cad.domain} · Team ELAVI</p>
            <h3 id="p-cad" className="t-h2 mt-3">
              <Link href={`/work/${cad.slug}`} className="link-quiet link">
                {cad.title}
              </Link>
            </h3>
            <p className="t-body mt-4">{cad.line}</p>
            <p className="t-small mt-4 text-ink-2">
              I built the frontend, worked on the backend integration with two teammates, and ran the study that improved the
              segmentation models. Smart India Hackathon 2026, problem 26012: Rank 1 in the college round.
            </p>
            <ul className="mt-6 t-small text-ink-2 space-y-1.5">
              <li>
                Drone-scene mIoU <span className="t-data text-ink">{CADASTRA.uavid.e1tta.toFixed(3)} → {CADASTRA.uavid.e4.toFixed(3)}</span>{' '}
                on UAVid’s 150 test frames, 8 classes
              </li>
              <li>
                Inria test IoU <span className="t-data text-ink">{CADASTRA.inria.e1tta.toFixed(3)} → {CADASTRA.inria.e4.toFixed(3)}</span>,
                same augmentation and threshold rules for both
              </li>
            </ul>
            <Link href={`/work/${cad.slug}`} className="mt-6 inline-flex items-center gap-2 link">
              Compare the models <span className="arrow" aria-hidden>→</span>
            </Link>
          </div>
        </article>

        {/* 03 — Depth Wizard: image to height, crossfade */}
        <article className="grid-12 gap-y-8 py-10 border-t border-b border-rule-soft" aria-labelledby="p-depth">
          <div className="col-span-12 md:col-span-5">
            <p className="t-label">{depth.domain} · team of two</p>
            <h3 id="p-depth" className="t-h2 mt-3">
              <Link href={`/work/${depth.slug}`} className="link-quiet link">
                {depth.title}
              </Link>
            </h3>
            <p className="t-body mt-4">{depth.line}</p>
            <p className="mt-6 flex items-baseline gap-4">
              <span className="font-display text-[clamp(2.4rem,4vw,3.4rem)] leading-none tracking-[-0.03em] num whitespace-nowrap">{DEPTH.headline.mae} m</span>
              <span className="t-small text-ink-2 max-w-[16rem]">
                mean absolute height error on 2,861 held-out tiles, against {DEPTH.baselines[0].mae} m for predicting 0 m everywhere
              </span>
            </p>
            <Link href={`/work/${depth.slug}`} className="mt-6 inline-flex items-center gap-2 link">
              Explore the height maps <span className="arrow" aria-hidden>→</span>
            </Link>
          </div>
          <Link
            href={`/work/${depth.slug}`}
            className="group col-span-12 md:col-span-6 md:col-start-7 relative block"
            data-reveal="wipe"
          >
            <span className="sr-only">{depth.title} case study: </span>
            <ViewTransition name={`media-${depth.slug}`} share="morph" default="none">
              <div className="relative aspect-square overflow-hidden bg-ink">
                <Image src="/work/depth-wizard/PHL_4529-rgb.webp" alt="" fill sizes="(min-width: 768px) 45vw, 100vw" className="object-cover" />
                <Image
                  src="/work/depth-wizard/PHL_4529-pred.webp"
                  alt=""
                  fill
                  sizes="(min-width: 768px) 45vw, 100vw"
                  className="object-cover [clip-path:inset(0_0_0_50%)] transition-[clip-path] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:[clip-path:inset(0_0_0_35%)]"
                />
                <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-paper/80 transition-[left] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:left-[35%]" />
              </div>
            </ViewTransition>
            <span className="absolute left-2 bottom-2 sm:left-3 sm:bottom-3 t-data text-[11px] bg-paper/90 px-2 py-1">image</span>
            <span className="absolute right-2 bottom-2 sm:right-3 sm:bottom-3 t-data text-[11px] bg-paper/90 px-2 py-1">predicted height, 0–31 m</span>
            <span className="block mt-2 t-small text-ink-2">GAMUS test tile, Philadelphia; prediction from the v4 run (test MAE 1.79 m).</span>
          </Link>
        </article>
      </div>
    </section>
  );
}
