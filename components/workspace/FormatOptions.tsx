import dynamic from "next/dynamic";
import { OptionToggle } from "@/components/ui/OptionToggle";
import { Stepper } from "@/components/ui/Stepper";
import { INK_NAMES, PAPERS, TEXT_SIZE, type ExportFormat, type ExportOptions } from "@/lib/exportFormat";
import { INKS, PAPER_COLORS } from "@/lib/notes/draw";

const HandPicker = dynamic(() => import("@/components/workspace/HandPicker"), { ssr: false });

type FormatOptionsProps = {
  format: ExportFormat;
  options: ExportOptions;
  onChange: <F extends ExportFormat>(format: F, partial: Partial<ExportOptions[F]>) => void;
};

export function FormatOptions({ format, options, onChange }: FormatOptionsProps) {
  if (format === "docx") {
    const o = options.docx;
    return (
      <>
        <OptionToggle<"letter" | "a4">
          label="Page Size"
          value={o.pageSize}
          onChange={(pageSize) => onChange("docx", { pageSize })}
          options={[
            { value: "letter", label: "Letter" },
            { value: "a4", label: "A4" },
          ]}
        />
        <OptionToggle<boolean>
          label="Title Page"
          value={o.titlePage}
          onChange={(titlePage) => onChange("docx", { titlePage })}
          options={[
            { value: false, label: "Inline" },
            { value: true, label: "Separate" },
          ]}
        />
      </>
    );
  }

  if (format === "xlsx") {
    const o = options.xlsx;
    return (
      <>
        <OptionToggle<boolean>
          label="Overview Sheet"
          value={o.includeOverview}
          onChange={(includeOverview) => onChange("xlsx", { includeOverview })}
          options={[
            { value: true, label: "On" },
            { value: false, label: "Off" },
          ]}
        />
        <OptionToggle<boolean>
          label="Freeze Header"
          value={o.freezeHeader}
          onChange={(freezeHeader) => onChange("xlsx", { freezeHeader })}
          options={[
            { value: true, label: "On" },
            { value: false, label: "Off" },
          ]}
        />
      </>
    );
  }

  if (format === "notes") {
    const o = options.notes;
    return (
      <>
        <HandPicker value={o.hand} onChange={(hand) => onChange("notes", { hand })} />
        <Stepper
          label="Text Size"
          value={o.textSize}
          {...TEXT_SIZE}
          suffix="%"
          onChange={(textSize) => onChange("notes", { textSize })}
        />
        <div role="group" aria-label="Ink" className="flex items-center justify-between gap-3 py-1.5">
          <span className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">Ink</span>
          <div className="flex gap-2">
            {INK_NAMES.map((ink) => (
              <Swatch
                key={ink}
                label={`${ink} ink`}
                color={INKS[ink]}
                active={o.ink === ink}
                onClick={() => onChange("notes", { ink })}
              />
            ))}
          </div>
        </div>
        <div role="group" aria-label="Paper colour" className="flex items-center justify-between gap-3 py-1.5">
          <span className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">Paper</span>
          <div className="flex gap-2">
            {PAPERS.map((paper) => (
              <Swatch
                key={paper}
                label={`${paper} paper`}
                color={PAPER_COLORS[paper]}
                active={o.paper === paper}
                onClick={() => onChange("notes", { paper })}
              />
            ))}
          </div>
        </div>
        <OptionToggle<typeof o.ruling>
          label="Lines"
          value={o.ruling}
          onChange={(ruling) => onChange("notes", { ruling })}
          options={[
            { value: "ruled", label: "Ruled" },
            { value: "grid", label: "Grid" },
            { value: "dotted", label: "Dots" },
            { value: "plain", label: "Plain" },
          ]}
        />
        <OptionToggle<typeof o.finish>
          label="Look"
          value={o.finish}
          onChange={(finish) => onChange("notes", { finish })}
          options={[
            { value: "clean", label: "Clean" },
            { value: "photo", label: "Photo" },
          ]}
        />
        <OptionToggle<typeof o.pageSize>
          label="Page Size"
          value={o.pageSize}
          onChange={(pageSize) => onChange("notes", { pageSize })}
          options={[
            { value: "a4", label: "A4" },
            { value: "letter", label: "Letter" },
          ]}
        />
      </>
    );
  }

  const o = options.pptx;
  return (
    <>
      <OptionToggle<"16:9" | "4:3">
        label="Slide Size"
        value={o.slideSize}
        onChange={(slideSize) => onChange("pptx", { slideSize })}
        options={[
          { value: "16:9", label: "16:9" },
          { value: "4:3", label: "4:3" },
        ]}
      />
      <OptionToggle<boolean>
        label="Title Slide"
        value={o.titleSlide}
        onChange={(titleSlide) => onChange("pptx", { titleSlide })}
        options={[
          { value: true, label: "On" },
          { value: false, label: "Off" },
        ]}
      />
    </>
  );
}

type SwatchProps = { label: string; color: string; active: boolean; onClick: () => void };

function Swatch({ label, color, active, onClick }: SwatchProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={[
        "h-5 w-5 border border-line transition-transform duration-150 hover:scale-110",
        active ? "outline outline-2 outline-offset-2 outline-ink" : "",
      ].join(" ")}
      style={{ background: color }}
    />
  );
}
