import type { ReactNode } from "react";

/**
 * Shared heading rhythm for homepage sections.
 */
export function SectionHeading({
  id,
  eyebrow: _eyebrow,
  title,
  description,
  action,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  void _eyebrow;
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="max-w-2xl">
        <h2
          id={id}
          className="font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl"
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
