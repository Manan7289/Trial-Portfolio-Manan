import type { Metadata } from 'next';
import Image from 'next/image';
import manifest from '@/public/data/vision-manifest.json';
import CaseShell, { Chapter, Figure, Note, P } from '@/components/case/CaseShell';
import HeightExplorer, { type Tile } from '@/components/viz/HeightExplorer';
import { DEPTH } from '@/data/facts';

export const metadata: Metadata = {
  title: 'Depth Wizard: height from a single satellite image',
  description:
    'Case study: above-ground height from one satellite image with Depth Anything V2 fine-tuned on GAMUS. 1.68 m MAE on 2,861 held-out tiles against 4.43 m for predicting zero, with real LiDAR comparisons and a 3D height viewer.',
  alternates: { canonical: '/work/depth-wizard' },
};

const CHAPTERS = [
  { id: 'problem', title: 'The problem' },
  { id: 'approach', title: 'Approach' },
  { id: 'results', title: 'Results against baselines' },
  { id: 'explore', title: 'Prediction against LiDAR' },
  { id: 'transfer', title: 'New places' },
  { id: 'limits', title: 'Limits' },
];

type DW = {
  depth_wizard: {
    source: string;
    note: string;
    run: { name: string; test_mae_m: number; test_rmse_m: number; test_corr: number; train_cities: string[] };
    tiles: Tile[];
  };
};
const D = (manifest as unknown as DW).depth_wizard;

export default function DepthPage() {
  const rows = [
    { name: 'Fine-tuned Depth Anything V2 Base (v3a_base)', rmse: DEPTH.headline.rmse, mae: DEPTH.headline.mae, corr: DEPTH.headline.corr, ours: true },
    ...DEPTH.baselines.map((b) => ({ ...b, ours: false })),
  ];
  return (
    <CaseShell
      slug="depth-wizard"
      kicker="Monocular height estimation · Smart India Hackathon 2026 · Sep 2026"
      title="Depth Wizard"
      dek="Above-ground height from a single satellite image. Depth Anything V2, fine-tuned on GAMUS and scored against LiDAR, feeds a surface model and a 3D viewer."
      facts={[
        { k: 'Team', v: 'Two; both across the whole pipeline' },
        { k: 'Problem', v: 'SIH26175 (ISRO / SAC)' },
        { k: 'Test set', v: 'GAMUS, 2,861 tiles' },
        { k: 'Evidence', v: 'Held-out test split and LiDAR' },
      ]}
      summary={[
        <>
          Mean absolute height error of <span className="num font-medium">{DEPTH.headline.mae} m</span> on 2,861 held-out GAMUS tiles, against{' '}
          <span className="num font-medium">{DEPTH.baselines[0].mae} m</span> for predicting 0 m everywhere and {DEPTH.baselines[2].mae} m for the
          model before fine-tuning.
        </>,
        <>In a city it never saw (Washington DC), error rises to {DEPTH.holdoutDC.mae} m MAE. GAMUS’s test tiles sit next to its training tiles, so the headline is optimistic about new places.</>,
        <>
          Against USGS 3DEP LiDAR at 8 sites, the full surface model averaged {DEPTH.lidar3dep.ours} m RMSE against {DEPTH.lidar3dep.glo30} m for
          Copernicus GLO-30 and {DEPTH.lidar3dep.fabdem} m for FABDEM. It wins in cities and loses over dense forest and flat farmland.
        </>,
        <>Tall buildings are its clearest failure: one test tile’s 135 m tower is predicted at about 50 m.</>,
      ]}
      chapters={CHAPTERS}
      media={
        <Image
          src="/work/depth-wizard/PHL_4529-rgb.webp"
          alt="Satellite tile of Philadelphia from the GAMUS test split"
          width={512}
          height={512}
          priority
          sizes="(min-width: 1024px) 38vw, 100vw"
          className="w-full h-auto"
        />
      }
    >
      <Chapter id="problem" n={1} title="The problem">
        <P>
          Problem SIH26175 asked for a digital surface model, the height of everything on the ground, from a single satellite image.
          Stereo pairs and LiDAR give that directly but are expensive or unavailable for most places; one image is what usually exists.
          Height from one view is ambiguous, so the useful question is how much a learned model gets right, and where it fails. I built it with one teammate; we both worked across the whole program and improved each other’s parts.
        </P>
      </Chapter>

      <Chapter id="approach" n={2} title="Approach">
        <P>
          The surface is split into two parts. Bare-earth terrain comes from a 30 m elevation model (FABDEM). Above-ground height, the
          hard part, comes from Depth Anything V2 fine-tuned on GAMUS: satellite images at 0.66 m per pixel with LiDAR heights, here from{' '}
          {D.run.train_cities.join(', ')} tiles. A GeoTIFF in gives an absolute surface in metres; a plain image gives a relative one,
          labelled as such.
        </P>
        <P>
          Each prediction also gets an uncertainty map from the spread over eight flipped and rotated passes. On GAMUS test tiles it
          tracks the real error with a Spearman correlation of 0.78–0.79.
        </P>
      </Chapter>

      <Chapter id="results" n={3} title="Results against baselines">
        <p id="depth-wizard-table-1" className="t-small text-ink-2 pb-2">GAMUS test split, 2,861 tiles, heights in metres, pooled over pixels. Model selection used the validation split only.</p>
        <div className="overflow-x-auto" role="region" aria-labelledby="depth-wizard-table-1" tabIndex={0}>
          <table aria-labelledby="depth-wizard-table-1" className="w-full min-w-[34rem] t-small border-collapse">
            <thead>
              <tr className="border-b border-ink/70 text-left">
                <th scope="col" className="py-2 pr-3 font-medium">Method</th>
                <th scope="col" className="py-2 pr-3 font-medium text-right">MAE</th>
                <th scope="col" className="py-2 pr-3 font-medium text-right">RMSE</th>
                <th scope="col" className="py-2 font-medium text-right">Correlation</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className={`border-b border-rule-soft ${r.ours ? '' : 'text-ink-2'}`}>
                  <td className="py-2 pr-3">{r.name}</td>
                  <td className={`py-2 pr-3 t-data text-right ${r.ours ? 'text-accent' : ''}`}>{r.mae.toFixed(2)}</td>
                  <td className="py-2 pr-3 t-data text-right">{r.rmse.toFixed(2)}</td>
                  <td className="py-2 t-data text-right">{r.corr == null ? '—' : r.corr.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note label="Sources">depth-wizard docs/RESULTS.md, generated by bench/report.py from result files.</Note>
      </Chapter>

      <Chapter id="explore" n={4} title="Prediction against LiDAR">
        <P>
          Four test tiles, from the easiest to the worst. Put the image, the LiDAR truth, the prediction or the absolute error side by
          side, read heights under the cursor, or open the 3D view, which drapes the image over either height grid at true scale.
        </P>
        <Figure
          n="4.1"
          caption={`Saved test tiles: the heights were predicted offline and stored; the page reads them and runs no model. These come from run ${D.run.name} (test MAE ${D.run.test_mae_m} m), not the headline run; per-tile figures are for each tile only.`}
          source={`${D.source}. ${D.note}`}
        >
          <HeightExplorer tiles={D.tiles} />
        </Figure>
        <P>
          The last tile shows the failure plainly. The LiDAR’s tallest structure is {D.tiles[3].max_height_lidar_m.toFixed(0)} m; the
          prediction peaks at {D.tiles[3].max_height_pred_m.toFixed(0)} m. Tall buildings are rare in the training data, and the model
          keeps heights low.
        </P>
      </Chapter>

      <Chapter id="transfer" n={5} title="New places">
        <P>
          GAMUS test tiles are spatially adjacent to its training tiles. A run trained without any Washington DC tiles and tested only on
          DC scored {DEPTH.holdoutDC.mae} m MAE and {DEPTH.holdoutDC.rmse} m RMSE over {DEPTH.holdoutDC.tiles} tiles, more than double the
          headline. That is the honest number for an unseen city.
        </P>
        <P>
          The full pipeline was also compared with USGS 3DEP LiDAR at 8 sites that are in no training set, using 0.6 m NAIP aerial images
          as input. Mean RMSE was {DEPTH.lidar3dep.ours} m, against {DEPTH.lidar3dep.glo30} m for Copernicus GLO-30 and{' '}
          {DEPTH.lidar3dep.fabdem} m for FABDEM alone.
        </P>
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            ['/depth_wizard/run_input.jpg', 'Input image in the Depth Wizard app', 'Input in the app'],
            ['/depth_wizard/run_height.jpg', 'Predicted height map in the Depth Wizard app', 'Its predicted height map'],
          ].map(([src, alt, cap]) => (
            <figure key={src}>
              <Image src={src} alt={alt} width={760} height={955} sizes="(min-width: 640px) 30vw, 100vw" className="w-full h-auto border border-rule" />
              <figcaption className="mt-2 t-small text-ink-2">{cap}</figcaption>
            </figure>
          ))}
        </div>
      </Chapter>

      <Chapter id="limits" n={6} title="Limits">
        <ul className="space-y-3 max-w-[44rem]">
          {[
            'The headline is optimistic about new places: GAMUS test tiles neighbour its training tiles. The held-out-city run is the fairer figure.',
            'The 3DEP comparison used aerial NAIP images, not satellite images, as input.',
            'Tall buildings are under-predicted, and dense forest and flat farmland are worse than the 30 m elevation models.',
            'The tiles on this page come from a run with 1.79 m test MAE; the headline run did not save samples.',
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
