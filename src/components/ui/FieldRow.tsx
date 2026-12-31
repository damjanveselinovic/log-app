import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * Card row for one value: label on the left, control on the right.
 * With `htmlFor`, tapping anywhere on the row focuses the input.
 */
export function FieldRow({
  label,
  htmlFor,
  detail,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor?: string;
  detail?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const Tag = htmlFor ? "label" : "div";
  return (
    <Tag
      htmlFor={htmlFor}
      className={cx("flex min-h-13 items-center gap-3 px-4 py-2", className)}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-body break-words">{label}</span>
        {detail && <span className="block text-footnote break-words text-label-2">{detail}</span>}
      </span>
      {children}
    </Tag>
  );
}

/** Unit suffix next to an input, e.g. "kcal". */
export function Unit({ children }: { children: ReactNode }) {
  return <span className="shrink-0 text-body text-label-2">{children}</span>;
}
