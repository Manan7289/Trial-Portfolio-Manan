'use client';

import Image from 'next/image';
import { useState } from 'react';

type Shot = { src: string; alt: string; label: string; cap: string };

/**
 * Screenshots of dronecore's own simulation viewer, one at a time at full column width so the
 * decision panel stays legible. These come from the 6-DOF twin, not from SITL.
 */
export default function TwinGallery({ shots }: { shots: Shot[] }) {
  const [i, setI] = useState(0);
  const s = shots[i];
  return (
    <figure className="my-8">
      <div className="seg mb-3" role="group" aria-label="Twin scenario">
        {shots.map((x, j) => (
          <button key={x.src} type="button" aria-pressed={i === j} onClick={() => setI(j)}>
            {x.label}
          </button>
        ))}
      </div>
      <Image src={s.src} alt={s.alt} width={1280} height={720} sizes="(min-width: 1024px) 70vw, 100vw" className="w-full h-auto border border-rule" />
      <figcaption className="mt-3 t-small text-ink-2 max-w-[46rem]">
        <span className="text-ink">Fig. 3.2</span> {s.cap} dronecore&apos;s own 6-DOF twin, not SITL: the right-hand panel lists each
        decision with what it saw and why.
      </figcaption>
    </figure>
  );
}
