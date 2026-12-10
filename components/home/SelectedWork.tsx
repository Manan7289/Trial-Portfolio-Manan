import Image from 'next/image';
import Link from 'next/link';
import { ViewTransition } from 'react';
import { PROJECTS } from '@/data/projects';
import { CADASTRA, DEPTH, EUROC } from '@/data/facts';
import IntegritySpark from '@/components/viz/IntegritySpark';
import SectionTitle from '@/components/site/SectionTitle';

function WorkbenchCrop({ src, label, big = false, step }: { src: string; label: string; big?: boolean; step: number }) {
  return (
    <div className="layer relative overflow-hidden bg-ink aspect-[566/494]" style={{ ['--i' as string]: step }}>
      <Image
        src={`/work/cadastraai/workbench/${src}.webp`}
        alt=""
        fill
        sizes={big ? '(min-width: 768px) 36vw, 66vw' : '(min-width: 768px) 18vw, 33vw'}
        className="object-cover"
      />
      <span className="layer-label absolute left-1.5 bottom-1.5 t-data text-[10.5px] whitespace-nowrap bg-paper/90 px-1.5 py-0.5">
        <span className="text-ink-2">{step + 1} · </span>
        {label}
      </span>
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
                <span className="t-data text-ink">9 of 12</span> GNSS-denied conditions met in simulation (each needs 10 of 10 seeded trials); cold start over hills and water in wind passed none
              </li>
            </ul>
            <Link href={`/work/${nav.slug}`} className="mt-6 inline-flex items-center gap-2 link">
              Read the research case study <span className="arrow" aria-hidden>→</span>
            </Link>
          </div>
          <figure className="col-span-12 md:col-span-7 md:pl-6" data-reveal="draw">
            <ViewTransition name={`media-${nav.slug}`} share="morph" default="none">
              <div>
                <IntegritySpark />
              </div>
            </ViewTransition>
            <figcaption className="mt-2 t-small text-ink-2">
              <span className="text-ink">Fig. 3</span> Position error (orange) against the filter’s own 3σ (green) on a 1 km leg in ArduCopter
              SITL with GNSS off. A LAND request came when 3σ passed the 20 m margin over home.
            </figcaption>
          </figure>
        </article>

        {/* 02 — CadastraAI: the team's own output on a real Indian survey, not a benchmark tile */}
        <article className="grid-12 gap-y-8 py-10 border-t border-rule-soft" aria-labelledby="p-cad">
          <figure className="col-span-12 order-2 md:order-1 md:col-span-7">
            <Link href={`/work/${cad.slug}`} className="layers block focus-visible:outline-offset-4" data-reveal="layers">
              <span className="sr-only">{cad.title} case study: </span>
              <ViewTransition name={`media-${cad.slug}`} share="morph" default="none">
                <div className="grid grid-cols-[2fr_1fr] gap-1.5 items-start">
                  <WorkbenchCrop src="parcels" label="266 parcels" big step={2} />
                  <div className="grid gap-1.5">
                    <WorkbenchCrop src="buildings" label="288 roofs" step={0} />
                    <WorkbenchCrop src="landcover" label="land cover" step={1} />
                  </div>
                </div>
              </ViewTransition>
            </Link>
            <figcaption className="mt-2 t-small text-ink-2">
              The team&apos;s workbench on a drone orthoimage of Singh Nagar, Vijayawada (OpenAerialMap, 2.9 cm), processed at 0.3 m. The layers in the order the
              workbench builds them: roofs, then land cover, then parcels drawn from both.
            </figcaption>
          </figure>
          <div className="col-span-12 order-1 md:order-2 md:col-span-4 md:col-start-9">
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
            className="group col-span-12 md:col-span-6 md:col-start-7 block"
            data-reveal="sweep"
          >
            <span className="sr-only">{depth.title} case study: </span>
            <span className="relative block">
              <ViewTransition name={`media-${depth.slug}`} share="morph" default="none">
                <span className="relative block aspect-square overflow-hidden bg-ink">
                  <Image src="/work/depth-wizard/PHL_4529-rgb.webp" alt="" fill sizes="(min-width: 768px) 45vw, 100vw" className="object-cover" />
                  <Image src="/work/depth-wizard/PHL_4529-pred.webp" alt="" fill sizes="(min-width: 768px) 45vw, 100vw" className="dw-pred object-cover" />
                  <span aria-hidden className="dw-split absolute inset-y-0 w-px bg-paper/80" />
                </span>
              </ViewTransition>
              <span className="absolute left-2 bottom-2 sm:left-3 sm:bottom-3 t-data text-[11px] bg-paper/90 px-2 py-1">image</span>
              <span className="absolute right-2 bottom-2 sm:right-3 sm:bottom-3 t-data text-[11px] bg-paper/90 px-2 py-1">predicted height, 0–31 m</span>
            </span>
            <span className="block mt-2 t-small text-ink-2">GAMUS test tile, Philadelphia; prediction from the v4 run (test MAE 1.79 m).</span>
          </Link>
        </article>
      </div>
    </section>
  );
}
