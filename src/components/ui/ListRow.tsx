import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** A row inside a Card: label on the left, value or control on the right. */
export function ListRow({
  label,
  detail,
  value,
  icon,
  tone = "default",
  className,
  children,
}: {
  label: ReactNode;
  detail?: ReactNode;
  value?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "danger" | "success";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cx("flex min-h-tap items-center gap-3 px-4 py-3", className)}>
      {icon && <span className="shrink-0 text-label-2">{icon}</span>}
      <div className="min-w-0 flex-1">
        <div className="text-body break-words">{label}</div>
        {detail && <div className="text-footnote break-words text-label-2">{detail}</div>}
      </div>
      {value !== undefined && (
        <div
          className={cx(
            "shrink-0 text-body",
            tone === "default" && "text-label-2",
            tone === "danger" && "text-danger",
            tone === "success" && "text-success",
          )}
        >
          {value}
        </div>
      )}
      {children}
    </div>
  );
}
