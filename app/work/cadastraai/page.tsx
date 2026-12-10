import type { Metadata } from 'next';
import Image from 'next/image';
import manifest from '@/public/data/vision-manifest.json';
import CaseShell, { Chapter, Figure, Note, P } from '@/components/case/CaseShell';
import { InriaCompare, UavidExplorer } from '@/components/viz/SegmentationLab';
import { CADASTRA } from '@/data/facts';

export const metadata: Metadata = {
  title: 'CadastraAI: segmentation for cadastral mapping',
  description:
    'Case study: a controlled segmentation study for CadastraAI (Smart India Hackathon 2026, problem 26012). Inria building IoU 0.748 → 0.789 and UAVid mIoU 0.643 → 0.702 against the hackathon models under the same test-time rules, with real per-pixel comparisons.',
  alternates: { canonical: '/work/cadastraai' },
};

const CHAPTERS = [
  { id: 'context', title: 'Context and my part' },
  { id: 'system', title: 'The workbench' },
  { id: 'study', title: 'The study' },
  { id: 'buildings', title: 'Buildings, pixel by pixel' },
  { id: 'scenes', title: 'Drone scenes by class' },
  { id: 'limits', title: 'Limits' },
];

const INRIA = [
  ['E0', 'Random Forest on hand-made pixel features', 0.3715, 0.4071],
  ['E1', 'Hackathon U-Net (re-scored)', 0.7395, 0.7477],
  ['E2', 'U-Net ResNet-34, new pipeline', 0.7689, 0.7758],
  ['E3', 'SegFormer-B2, new pipeline', 0.7853, 0.789],
  ['E5', 'SegFormer-B2 + edge head', 0.7892, 0.7952],
  ['E6', 'SegFormer-B4 + edge head, all tiles', 0.7828, 0.7869],
] as const;

const UAVID = [
  ['E0', 'Random Forest on hand-made pixel features', 0.2498, 0.2498],
  ['E1', 'Hackathon U-Net (re-scored)', 0.6344, 0.6425],
  ['E2', 'U-Net ResNet-34, new pipeline', 0.667, 0.6735],
  ['E3', 'SegFormer-B2, new pipeline', 0.7004, 0.7022],
] as const;

type Man = {
  cadastraai: {
    inria: { note: string; samples: { id: string; stats: { e1: { iou_this_crop: number; fp_px: number; fn_px: number }; e4: { iou_this_crop: number; fp_px: number; fn_px: number } } }[] };
    uavid: { note: string; classes: { name: string; rgb: [number, number, number] }[]; samples: { id: string; class_share: Record<'gt' | 'e1' | 'e4', Record<string, number>> }[] };
  };
};
const MAN = manifest as unknown as Man;

function ResultTable({ id, rows, metric, caption }: { id: string; rows: readonly (readonly [string, string, number, number])[]; metric: string; caption: string }) {
  const best = Math.max(...rows.map((r) => r[3]));
  return (
    <>
    <p id={id} className="t-small text-ink-2 pb-2">{caption}</p>
    <div className="overflow-x-auto" role="region" aria-labelledby={id} tabIndex={0}>
      <table aria-labelledby={id} className="w-full min-w-[34rem] t-small border-collapse">
        <thead>
          <tr className="border-b border-ink/70 text-left">
            <th scope="col" className="py-2 pr-3 font-medium">Exp</th>
            <th scope="col" className="py-2 pr-3 font-medium">Model</th>
            <th scope="col" className="py-2 pr-3 font-medium text-right">{metric}</th>
            <th scope="col" className="py-2 font-medium text-right">{metric} with TTA</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className={`border-b border-rule-soft ${r[0] === 'E1' ? 'text-ink-2' : ''}`}>
              <td className="py-2 pr-3 t-data">{r[0]}</td>
              <td className="py-2 pr-3">{r[1]}</td>
              <td className="py-2 pr-3 t-data text-right">{r[2].toFixed(4)}</td>
              <td className={`py-2 t-data text-right ${r[3] === best ? 'text-accent' : ''}`}>{r[3].toFixed(4)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

export default function CadastraPage() {
  return (
    <CaseShell
      slug="cadastraai"
      kicker="Geospatial computer vision · Team ELAVI · Aug – Dec 2026"
      title="CadastraAI"
      dek="Drone orthoimagery to building footprints, land use and parcel polygons for cadastral mapping. I built the workbench’s frontend, worked on the backend integration with two teammates, and ran the study that improved the segmentation models."
      facts={[
        { k: 'Role', v: 'Frontend, integration, model study' },
        { k: 'Team', v: 'ELAVI; course study with Panav Gupta' },
        { k: 'Hackathon', v: 'SIH 2026, PS 26012: Rank 1, college round' },
        { k: 'Evidence', v: 'Held-out test sets' },
      ]}
      summary={[
        <>
          On Inria’s 25 held-out tiles, building IoU went from <span className="num font-medium">{CADASTRA.inria.e1tta.toFixed(3)}</span> for the hackathon
          U-Net to <span className="num font-medium">{CADASTRA.inria.e4.toFixed(3)}</span> for a SegFormer-B2, both scored with the same test-time
          augmentation and threshold rules.
        </>,
        <>
          On UAVid’s 150 test frames, 8-class mIoU went from <span className="num font-medium">{CADASTRA.uavid.e1tta.toFixed(3)}</span> to{' '}
          <span className="num font-medium">{CADASTRA.uavid.e4.toFixed(3)}</span>.
        </>,
        <>A model with 2.5× the parameters (E6) did not beat the smaller one. The comparisons below use the saved masks, including crops where E4 makes more false positives.</>,
        <>I built the workbench frontend and worked on backend integration with two teammates; the Indian roof and parcel models are teammates’ work.</>,
      ]}
      chapters={CHAPTERS}
      media={
        <figure>
          <Image
            src="/work/cadastraai/workbench/parcels.webp"
            alt="Drone orthoimage of Singh Nagar, Vijayawada, with 266 parcel outlines drawn by the team’s system"
            width={566}
            height={494}
            priority
            sizes="(min-width: 1024px) 38vw, 100vw"
            className="w-full h-auto"
          />
          <figcaption className="mt-2 t-small text-ink-2">
            Singh Nagar, Vijayawada: 266 parcels from the team&apos;s workbench. Imagery: OpenAerialMap, 2.9 cm.
          </figcaption>
        </figure>
      }
    >
      <Chapter id="context" n={1} title="Context and my part">
        <P>
          Smart India Hackathon 2026 problem 26012 asked for automated parcel mapping and cadastral feature extraction from drone imagery.
          Team ELAVI’s system takes a surveyor’s orthoimage, segments buildings, roads and land cover, builds parcel polygons, flags
          encroachments and opens the result in a Web-GIS workbench for review and export. I built that workbench’s frontend and worked on the backend integration with two teammates. It ranked first in the college round.
        </P>
        <P>
          The hackathon’s segmentation models had never been scored on a held-out test set. In the AI and ML course that followed, I
          designed and ran a controlled study to do that and to see what a better training pipeline would change. Panav Gupta tested the
          demo, checked the report’s numbers and prepared the presentation.
        </P>
        <Note label="Sources">cadstrai results/summary.md (generated by ml/report.py) and report/details.json for contributions.</Note>
      </Chapter>

      <Chapter id="system" n={2} title="The workbench">
        <P>
          This is the part of the product I built: the Web-GIS workbench a surveyor uses to check the models’ output, step by step, on a
          drone orthoimage of Singh Nagar, Vijayawada (OpenAerialMap, 2.9 cm per pixel, processed at 0.3 m). The roof and parcel models
          behind it are teammates’ work; I built the frontend and worked on the backend integration with two teammates.
        </P>
        <Figure n="2.1" caption="Step 4 of the review: 266 numbered parcels over the orthoimage, with the editing tools a surveyor uses to fix them." source="cadstrai: frontend/workbench.html, screenshot of the team’s demo">
          <Image src="/cadastral_ai/step4_parcels.jpg" alt="The CadastraAI workbench showing 266 parcel outlines over a drone orthoimage, with tools to select, split, merge and redraw boundaries" width={1024} height={785} sizes="(min-width: 1024px) 70vw, 100vw" className="w-full h-auto border border-rule" />
        </Figure>
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            ['/cadastral_ai/step2_buildings.jpg', 'The workbench at step 2: 288 roof outlines; dashed ones were missed by the roof model and found by the land-cover model', 'Step 2: 288 roofs. Dashed outlines are flagged for the surveyor to check.'],
            ['/cadastral_ai/step3_landcover.jpg', 'The workbench at step 3: land-cover classes over the orthoimage', 'Step 3: land cover.'],
          ].map(([src, alt, cap]) => (
            <figure key={src}>
              <Image src={src} alt={alt} width={1024} height={785} sizes="(min-width: 640px) 35vw, 100vw" className="w-full h-auto border border-rule" />
              <figcaption className="mt-2 t-small text-ink-2">{cap}</figcaption>
            </figure>
          ))}
        </div>
        <P>
          Separately, the team’s Mask R-CNN roof model, fine-tuned on hand-labelled Indian roofs, raised building IoU on held-out Indian
          crops from {CADASTRA.roofIoU.before} to {CADASTRA.roofIoU.after}. That is a different test from Inria and is not part of my study.
        </P>
      </Chapter>

      <Chapter id="study" n={3} title="The study">
        <P>
          Each experiment changes one thing. E1 re-scores the hackathon U-Net. E2 keeps the architecture and changes the training
          pipeline: random zoom and rotate crops, colour and blur, rare-class sampling, warm-up with a cosine schedule, and weight
          averaging. E3 swaps in a SegFormer-B2 with the same pipeline. E4 is the model with the best validation score plus test-time
          augmentation and a threshold tuned on validation only.
        </P>
        <ResultTable id="inria-results"
          rows={INRIA}
          metric="IoU"
          caption="Building footprints, Inria: tiles 9–13 of five cities, 25 full 5000 × 5000 tiles. E4 is E3 with TTA and a tuned threshold (0.7890)."
        />
        <ResultTable id="uavid-results" rows={UAVID} metric="mIoU" caption="Drone scenes, UAVid: official test split, 150 frames from 15 flights, 8 classes. E4 is E3 with TTA (0.7022)." />
        <Note label="Reading the gain fairly">
          Against the hackathon model scored without TTA, E4’s gain looks larger. The fair comparison gives both the same test-time
          rules: +0.041 IoU on Inria and +0.060 mIoU on UAVid. The edge head (E5) separates touching roofs and is best on Inria at
          0.7952 with TTA.
        </Note>
      </Chapter>

      <Chapter id="buildings" n={4} title="Buildings, pixel by pixel">
        <P>
          Put any two layers side by side: the image, the ground truth, either model’s prediction, or either model’s error map, where
          orange is a false positive and green a missed building. Zoom in to see where the outlines differ.
        </P>
        <Figure n="4.1" caption="Three Inria test crops. The predictions and error maps were computed offline from the saved model outputs; nothing runs a model in your browser. IoU here is for the crop only, not the test-set metric." source={MAN.cadastraai.inria.note}>
          <InriaCompare samples={MAN.cadastraai.inria.samples} />
        </Figure>
      </Chapter>

      <Chapter id="scenes" n={5} title="Drone scenes by class">
        <P>
          UAVid has eight classes and very different class sizes, which is why rare-class sampling mattered. Choose a class to see where
          the truth or a model puts it; the table gives each class’s share of the crop’s pixels.
        </P>
        <Figure n="5.1" caption="Three UAVid test frames. The class masks are saved model outputs; the browser only recolours them, it does not run the model." source={MAN.cadastraai.uavid.note}>
          <UavidExplorer classes={MAN.cadastraai.uavid.classes} samples={MAN.cadastraai.uavid.samples} />
        </Figure>
      </Chapter>

      <Chapter id="limits" n={6} title="Limits">
        <ul className="space-y-3 max-w-[44rem]">
          {[
            'Neither test set is Indian: Inria covers cities in the US and Austria. The study does not measure how far the gain carries to Indian villages.',
            'The crops on this page come from the report’s figure at reduced resolution. Their per-crop IoU is illustrative; the tables are the test-set results.',
            'The larger SegFormer-B4 (E6) got the same 10,000 training steps as E5; “bigger did not help” holds for that budget.',
          ].map((l) => (
            <li key={l} className="flex gap-3">
              <span aria-hidden className="text-accent">—</span>
              <span>{l}</span>
            </li>
          ))}
        </ul>
      </Chapter>
    </CaseShell>
  );
}
