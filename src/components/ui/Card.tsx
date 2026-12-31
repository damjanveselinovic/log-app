import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Rounded surface. Children separated by hairlines when `divided`. */
export function Card({
  className,
  divided = false,
  ...props
}: ComponentProps<"div"> & { divided?: boolean }) {
  return (
    <div
      className={cx(
        "overflow-hidden rounded-card bg-surface shadow-card",
        divided && "divide-y divide-separator",
        className,
      )}
      {...props}
    />
  );
}

/** Grouped section like iOS Settings: small caps title, card, optional footer. */
export function Section({
  title,
  footer,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  footer?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("mb-8 animate-enter", className)}>
      {(title || action) && (
        <div className="flex items-end justify-between px-4 pb-2">
          {title && (
            <h2 className="text-footnote font-medium tracking-wide text-label-2 uppercase">
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
      {footer && <p className="px-4 pt-2 text-footnote text-label-2">{footer}</p>}
    </section>
  );
}
