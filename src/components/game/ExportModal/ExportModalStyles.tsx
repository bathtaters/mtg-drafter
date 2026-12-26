import { ReactNode } from "react";

type Children = { children: ReactNode };

export const exportToggleStyle = "p-0 gap-4",
  exportSelectorStyle = "select-secondary w-full";

export const ExportModalStyle = ({ children }: Children) => (
  <div className="flex flex-col gap-4">{children}</div>
);

export const ExportHintStyle = ({ children }: Children) => (
  <p className="text-sm opacity-70 mt-2">{children}</p>
);

export const ExportLabelStyle = ({
  htmlFor,
  children,
}: Children & { htmlFor: string }) => (
  <label htmlFor={htmlFor} className="block text-base mb-2">
    {children}
  </label>
);

export const ExportTipStyle = ({
  tip,
  children,
}: Children & { tip: string }) => (
  <span className="tooltip tooltip-secondary tooltip-top" data-tip={tip}>
    {children}
  </span>
);
