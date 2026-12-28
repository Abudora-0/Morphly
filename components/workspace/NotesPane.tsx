import dynamic from "next/dynamic";
import type { NotesOptions } from "@/lib/exportFormat";
import type { MorphlyDocument } from "@/lib/parser/schema";

const NotesPreview = dynamic(() => import("@/components/workspace/NotesPreview"), { ssr: false });

/** The handwritten pages, beside the text so each change shows as it is made. */
export function NotesPane({ doc, options }: { doc: MorphlyDocument; options: NotesOptions }) {
  return (
    <div className="flex w-full flex-col lg:min-h-0 lg:w-[min(440px,32vw)] lg:shrink-0">
      <div className="border-b border-line px-4 py-2.5">
        <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">Page Preview</h2>
      </div>
      <div className="max-h-[70dvh] min-h-48 flex-1 overflow-y-auto bg-line/20 lg:max-h-none">
        <NotesPreview doc={doc} options={options} />
      </div>
    </div>
  );
}
