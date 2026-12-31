import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

type Variant = "primary" | "secondary" | "plain" | "destructive";
type Size = "lg" | "md" | "sm";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-contrast",
  secondary: "bg-fill text-accent",
  plain: "bg-transparent text-accent",
  destructive: "bg-fill text-danger",
};

const sizes: Record<Size, string> = {
  lg: "h-13 px-5 rounded-control text-headline font-semibold",
  md: "h-11 px-4 rounded-control text-body font-medium",
  sm: "h-8 px-3 rounded-full text-subhead font-medium",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cx(
    "inline-flex select-none items-center justify-center gap-2 transition duration-200 ease-apple",
    "active:scale-[0.97] active:opacity-80 disabled:opacity-40 disabled:active:scale-100",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClasses({ variant, size, className })} {...props} />;
}
