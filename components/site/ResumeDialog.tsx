'use client';
/**
 * The résumé preview: a modal <dialog> (the browser traps focus inside it and closes it on Escape) holding the real
 * page rendered from the PDF, with zoom, download and a link to the original. Desktop readers can also open the
 * native viewer inline. Some browsers advertise PDF support even when their embedded viewer paints a blank frame. While it is open the page
 * behind does not scroll (its scrollbar's space is kept, so nothing shifts) and the 3D scene stops drawing; on close,
 * focus goes back to the link that opened it and the page is exactly where it was.
 */
import Image from 'next/image';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { RESUME_PDF } from '@/data/site';
import { setScenePaused } from '@/lib/scene-pause';

const PAGE_IMAGE = '/resume/Manan_Garg_Resume-1.webp';

function canShowPdfInline() {
  // Windows WebKit advertises a PDF viewer but leaves a blank frame.
  const windowsWebKit = navigator.platform === 'Win32' && /AppleWebKit/.test(navigator.userAgent)
    && !/Chrome\//.test(navigator.userAgent);
  return !windowsWebKit && navigator.pdfViewerEnabled === true
    && matchMedia('(pointer: fine)').matches && window.innerWidth >= 768;
}

export default function ResumeDialog({
  onClose,
  trigger,
}: {
  onClose: () => void;
  trigger: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [canEmbed] = useState(canShowPdfInline);
  const [inline, setInline] = useState(false);
  const [zoomed, setZoomed] = useState(false);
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
    const position = { left: window.scrollX, top: window.scrollY, behavior: 'instant' } as const;
    const before = { overflow: html.style.overflow, gutter: html.style.scrollbarGutter };
    setScenePaused(true);
    window.scrollTo(position); // Stop a native smooth chapter jump at its current pixel.
    if (innerWidth > html.clientWidth) html.style.scrollbarGutter = 'stable';
    html.style.overflow = 'hidden';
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
      if (opener?.isConnected) {
        if (scrollX !== position.left || scrollY !== position.top) window.scrollTo(position);
        opener.focus({ preventScroll: true });
      }
      setScenePaused(false);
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
            {canEmbed && (
              <button type="button" className="resume-btn" onClick={() => setInline(!inline)}>
                {inline ? 'Page preview' : 'PDF viewer'}
              </button>
            )}
            <a className="resume-btn" href={RESUME_PDF} download="Manan_Garg_Resume.pdf">
              Download
            </a>
            <a className="resume-btn" href={RESUME_PDF} target="_blank" rel="noopener">
              Open PDF<span className="sr-only"> in new tab</span>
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
            <button
              type="button"
              className="resume-zoom"
              aria-label="Enlarge résumé preview"
              aria-pressed={zoomed}
              onClick={() => setZoomed(!zoomed)}
            >
              <Image
                className="resume-page"
                src={PAGE_IMAGE}
                width={1224}
                height={1584}
                sizes="(max-width: 38rem) 200vw, 76.5rem"
                alt="Manan Garg’s one-page résumé. The PDF links provide selectable text."
              />
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
