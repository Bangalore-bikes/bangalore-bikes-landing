import type { ReactNode } from "react";

/**
 * One heading rhythm for every homepage block. The eyebrow keeps sections
 * distinguishable without stacking another row of oversized display type.
 */
export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  action,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="max-w-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          <span aria-hidden="true" className="mr-2 text-dixie-700 dark:text-dixie-400">
            /
          </span>
          {eyebrow}
        </p>
        <h2
          id={id}
          className="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-2 max-w-prose leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
