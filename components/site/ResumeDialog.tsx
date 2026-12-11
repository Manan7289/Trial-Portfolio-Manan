'use client';
/**
 * The résumé preview: a modal <dialog> (the browser traps focus inside it and closes it on Escape) holding the real
 * PDF, with Download, Open in new tab and Close. Where the browser cannot show a PDF inline (most phones, or a
 * viewer that is switched off) it shows the page as an image instead of an empty frame. While it is open the page
 * behind does not scroll (its scrollbar's space is kept, so nothing shifts) and the 3D scene stops drawing; on close,
 * focus goes back to the link that opened it and the page is exactly where it was.
 */
import Image from 'next/image';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { RESUME_PDF } from '@/data/site';
import { setScenePaused } from '@/lib/scene-pause';

const PAGE_IMAGE = '/resume/Manan_Garg_Resume-1.webp';

function canShowPdfInline() {
  return navigator.pdfViewerEnabled === true && matchMedia('(pointer: fine)').matches && window.innerWidth >= 768;
}

export default function ResumeDialog({
  onClose,
  trigger,
}: {
  onClose: () => void;
  trigger: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [inline] = useState(canShowPdfInline);
  const pressedOutside = useRef(false);
  // opened once per mount: a parent re-render (a new onClose) must not close and reopen it
  const done = useRef(onClose);
  useEffect(() => {
    done.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const html = document.documentElement;
    const before = { overflow: html.style.overflow, gutter: html.style.scrollbarGutter };
    if (html.scrollHeight > html.clientHeight) html.style.scrollbarGutter = 'stable';
    html.style.overflow = 'hidden';
    setScenePaused(true);
    dialog.showModal();
    // start on Close: the page behind is one Escape or one press away
    dialog.querySelector<HTMLElement>('.resume-btn-solid')?.focus();
    // a close event queued by an earlier close() (React runs effects twice in development) must not close it again
    const closed = () => {
      if (!dialog.open) done.current();
    };
    dialog.addEventListener('close', closed);
    const opener = trigger.current;
    return () => {
      dialog.removeEventListener('close', closed);
      if (dialog.open) dialog.close();
      html.style.overflow = before.overflow;
      html.style.scrollbarGutter = before.gutter;
      setScenePaused(false);
      opener?.focus({ preventScroll: true });
    };
  }, [trigger]);

  return (
    <dialog
      ref={ref}
      className="resume-dialog"
      aria-labelledby="resume-dialog-title"
      onPointerDown={(e) => {
        pressedOutside.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // a click on the backdrop (the dialog itself, outside its panel) closes it; a drag that began inside the panel,
        // such as selecting text, does not
        if (e.target === e.currentTarget && pressedOutside.current) e.currentTarget.close();
      }}
    >
      <div className="resume-panel">
        <div className="resume-bar">
          <h2 id="resume-dialog-title" className="resume-title">
            Résumé
          </h2>
          <div className="resume-actions">
            <a className="resume-btn" href={RESUME_PDF} download="Manan_Garg_Resume.pdf">
              Download
            </a>
            <a className="resume-btn" href={RESUME_PDF} target="_blank" rel="noopener">
              Open in new tab
            </a>
            <button type="button" className="resume-btn resume-btn-solid" onClick={() => ref.current?.close()}>
              Close
            </button>
          </div>
        </div>
        <div className="resume-body">
          {inline ? (
            <iframe className="resume-frame" src={`${RESUME_PDF}#navpanes=0&view=FitH`} title="Manan Garg’s résumé (PDF)" />
          ) : (
            <Image
              className="resume-page"
              src={PAGE_IMAGE}
              width={1224}
              height={1584}
              sizes="(max-width: 56rem) 100vw, 56rem"
              alt="Manan Garg’s résumé, one page. Open it in a new tab or download it for selectable text."
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
