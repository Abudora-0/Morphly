"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { buildAlphabet } from "@/lib/handwriting/alphabet";
import { alphabetPen } from "@/lib/handwriting/alphabetPen";
import { findSquare, flatten, orderCorners, readLetters, type Gray, type Point, type SheetLetters } from "@/lib/handwriting/scan";
import { CHARS, SHEET, drawSheet } from "@/lib/handwriting/sheet";
import { save } from "@/lib/handwriting/store";
import { buildPdf, type PdfImage } from "@/lib/notes/pdf";
import { PAGE_SIZES } from "@/lib/notes/layout";
import { preparePen } from "@/lib/notes/pens";
import { triggerDownload } from "@/lib/download";

const SHEET_PAGES = 3;
const PHOTO_LIMIT = 2400;
const SAMPLE = "The quick brown fox jumps over the lazy dog, 0123456789!";

type Photo = { canvas: HTMLCanvasElement; gray: Gray; url: string };

const button =
  "cursor-pointer border border-line px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-ink transition-colors duration-150 hover:bg-line/40 focus-within:outline-2 focus-within:outline-ink active:scale-[0.98]";

export function HandwritingDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [queue, setQueue] = useState<File[]>([]);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [taps, setTaps] = useState<Point[]>([]);
  const [sheets, setSheets] = useState<SheetLetters[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => dialog.current?.showModal(), []);

  const next = queue[0];
  useEffect(() => {
    if (!next) return;
    let cancelled = false;
    openPhoto(next).then(
      (opened) => !cancelled && setPhoto(opened),
      () => {
        if (cancelled) return;
        setMessage(`${next.name} could not be opened. Try a JPG or PNG photo.`);
        setQueue((files) => files.slice(1));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [next]);

  function donePhoto() {
    setPhoto(null);
    setTaps([]);
    setQueue((files) => files.slice(1));
  }

  function tap(e: React.MouseEvent<HTMLImageElement>) {
    if (!photo) return;
    const box = e.currentTarget.getBoundingClientRect();
    const scale = photo.gray.width / box.width;
    const found = findSquare(photo.gray, [(e.clientX - box.left) * scale, (e.clientY - box.top) * scale]);
    if (!found) {
      setMessage("No black square there. Tap the middle of one.");
      return;
    }
    setMessage(null);
    const points = [...taps, found];
    if (points.length < 4) {
      setTaps(points);
      return;
    }

    try {
      const letters = readLetters(flatten(photo.gray, orderCorners(points)));
      if (Object.keys(letters).length < 10) throw new Error();
      setSheets((all) => [...all, letters]);
      donePhoto();
    } catch {
      setTaps([]);
      setMessage("Hardly any writing was found. Check all four squares and tap them again.");
    }
  }

  async function use() {
    try {
      await save("sheets", sheets);
      onSaved();
      onClose();
    } catch {
      setMessage("Your browser would not save this. Check that site storage is allowed.");
    }
  }

  const missing = CHARS.filter((char) => sheets.every((sheet) => !sheet[char]));

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="handwriting-title"
      className="m-auto max-h-[92dvh] w-[min(640px,94vw)] overflow-y-auto border border-ink bg-paper p-0 text-ink backdrop:bg-ink/50"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <h2 id="handwriting-title" className="font-mono text-[11px] uppercase tracking-wider">
          Your handwriting
        </h2>
        <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-ink-soft hover:text-ink">
          <Icon name="close" className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-4 px-5 py-4 text-sm leading-relaxed">
        {!photo && (
          <>
            <ol className="list-decimal space-y-1 pl-5">
              <li>Print the sheet. One page is enough; fill two or three and your letters will vary.</li>
              <li>Write in the boxes with a dark pen, sitting each letter on the solid line.</li>
              <li>Photograph each page flat and in good light, then add the photos here.</li>
            </ol>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={downloadSheet} className={button}>
                Download sheet
              </button>
              <label className={button}>
                Add photos
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    setMessage(null);
                    setQueue(Array.from(e.target.files ?? []));
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </>
        )}

        {message && (
          <p role="alert" className="border-l-2 border-ppt pl-3 font-mono text-xs">
            {message}
          </p>
        )}

        {photo && (
          <>
            <p>Tap the four black squares, in any order. {4 - taps.length} to go.</p>
            <div className="relative mx-auto w-fit">
              {/* A local object URL, so next/image has nothing to optimise. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="Your filled sheet" onClick={tap} className="block max-h-[62dvh] max-w-full cursor-crosshair" />
              {taps.map(([x, y], i) => (
                <span
                  key={i}
                  aria-hidden
                  className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-paper bg-ppt"
                  style={{ left: `${(x / photo.gray.width) * 100}%`, top: `${(y / photo.gray.height) * 100}%` }}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setTaps([])} className={button}>
                Start again
              </button>
              <button type="button" onClick={donePhoto} className={button}>
                Skip this photo
              </button>
            </div>
          </>
        )}

        {!photo && sheets.length > 0 && (
          <div className="space-y-3 border-t border-line pt-4">
            <p>
              {sheets.length} {sheets.length === 1 ? "page" : "pages"} read.{" "}
              {missing.length === 0 ? (
                "Every character was found."
              ) : (
                <>
                  Not found, so these will be written for you:{" "}
                  <span className="font-mono">{missing.join(" ")}</span>
                </>
              )}
            </p>
            <Sample sheets={sheets} />
            <div className="flex gap-2">
              <button type="button" onClick={use} className={`${button} bg-ink text-paper hover:bg-ink/85`}>
                Use my handwriting
              </button>
              <button type="button" onClick={() => setSheets([])} className={button}>
                Discard
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

/** A line written with the letters just read, before anything is saved. */
function Sample({ sheets }: { sheets: SheetLetters[] }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    preparePen("nothing", SAMPLE).then((fallback) => {
      const ctx = ref.current?.getContext("2d");
      if (cancelled || !ctx) return;
      const pen = alphabetPen(buildAlphabet(sheets), fallback);
      const style = { size: 44 };
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

      let x = 20;
      let y = 70;
      let seed = 0;
      const random = () => (Math.sin(++seed * 12.9898) * 43758.5453) % 1;
      for (const word of SAMPLE.split(/(?<=\s)/)) {
        const width = pen.measure(ctx, word, style);
        if (x + width > ctx.canvas.width - 20) {
          x = 20;
          y += 72;
        }
        ctx.save();
        ctx.translate(x, y);
        pen.write(ctx, word, style, "#1f3a8a", () => Math.abs(random()));
        ctx.restore();
        x += width;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sheets]);

  return <canvas ref={ref} width={900} height={180} aria-label="Sample of your handwriting" className="w-full border border-line bg-white" />;
}

async function openPhoto(file: File): Promise<Photo> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, PHOTO_LIMIT / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const gray = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < gray.length; i++) {
    gray[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
  }
  return {
    canvas,
    gray: { data: gray, width: canvas.width, height: canvas.height },
    url: canvas.toDataURL("image/jpeg", 0.85),
  };
}

async function downloadSheet() {
  const canvas = document.createElement("canvas");
  canvas.width = SHEET.width;
  canvas.height = SHEET.height;
  const ctx = canvas.getContext("2d")!;
  const images: PdfImage[] = [];

  for (let page = 1; page <= SHEET_PAGES; page++) {
    drawSheet(ctx, page, SHEET_PAGES);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
    if (!blob) return;
    images.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height });
  }
  const pdf = new Blob([buildPdf(images, PAGE_SIZES.a4.points)], { type: "application/pdf" });
  triggerDownload(pdf, "morphly-handwriting-sheet.pdf");
}
