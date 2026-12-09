import { z } from "zod";

const httpsImage = /^https:\/\/[^\s]+$/i;

/**
 * The public face of an account. Handles are not editable here: they are the
 * permanent URL for a rider's published work.
 */
export const profileInputSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Use at least two characters")
      .max(60, "Keep the name under 60 characters"),
    bio: z.string().trim().max(600, "Keep the bio under 600 characters").optional(),
    bikeFlair: z
      .string()
      .trim()
      .max(60, "Keep the motorcycle flair under 60 characters")
      .optional(),
    ridingArea: z
      .string()
      .trim()
      .max(40, "Keep the riding area under 40 characters")
      .optional(),
    avatarUrl: z
      .string()
      .trim()
      .max(2048)
      .refine(
        (value) => value === "" || httpsImage.test(value),
        "Avatars must use an https URL",
      )
      .optional(),
    bikeImageUrl: z
      .string()
      .trim()
      .max(2048)
      .refine(
        (value) => value === "" || httpsImage.test(value),
        "Bike photos must use an https URL",
      )
      .optional(),
  })
  .strict();

export type ProfileInput = z.infer<typeof profileInputSchema>;

export type NormalizedProfile = {
  displayName: string;
  bio: string | null;
  bikeFlair: string | null;
  ridingArea: string | null;
  avatarUrl: string | null;
  bikeImageUrl: string | null;
};

export function normalizeProfileInput(input: ProfileInput): NormalizedProfile {
  return {
    displayName: input.displayName.trim(),
    bio: input.bio?.trim() ? input.bio.trim() : null,
    bikeFlair: input.bikeFlair?.trim() ? input.bikeFlair.trim() : null,
    ridingArea: input.ridingArea?.trim() ? input.ridingArea.trim() : null,
    avatarUrl: input.avatarUrl?.trim() ? input.avatarUrl.trim() : null,
    bikeImageUrl: input.bikeImageUrl?.trim() ? input.bikeImageUrl.trim() : null,
  };
}
