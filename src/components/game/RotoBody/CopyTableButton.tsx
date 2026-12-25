import { useEffect, useState } from "react";
import { copyRichText } from "components/base/libs/share";
import { ExportIcon } from "components/svgs/MenuIcons";
import { SuccessIcon } from "components/svgs/AlertIcons";
import { type ExportTable, toHtmlTable, toTsv } from "./export.utils";

// (A copy that worked just shows a check mark)
const resultText = {
  copy: "",
  error: "Copy failed",
  unavailable: "Not available in this browser",
};

/** Copies a table to the clipboard, ready to paste into Excel / Google Sheets. */
export default function CopyTableButton({
  getTable,
  disabled,
  label = "Copy",
  className = "",
}: {
  getTable: () => ExportTable;
  disabled?: boolean;
  /** (Empty for just the icon) */
  label?: string;
  className?: string;
}) {
  const [result, setResult] = useState<keyof typeof resultText>();
  useEffect(() => {
    if (!result) return;
    const timeout = setTimeout(() => setResult(undefined), 2000);
    return () => clearTimeout(timeout);
  }, [result]);

  const copy = () => {
    const table = getTable();
    copyRichText(toTsv(table), toHtmlTable(table)).then(setResult);
  };

  return (
    <button
      type="button"
      className={`btn btn-sm btn-outline btn-secondary gap-1 ${className}`}
      title="Copy as a table to paste into Excel or Google Sheets"
      aria-label={label || "Copy"}
      disabled={disabled}
      onClick={copy}
    >
      {result === "copy" ? (
        <SuccessIcon className="w-4 h-4" />
      ) : (
        <ExportIcon className="w-4" />
      )}
      {result && result !== "copy" ? resultText[result] : label}
    </button>
  );
}
