"use client";

import { ImagePlus, X } from "lucide-react";
import { useState } from "react";

import { ImagePicker, type PickedImage } from "@/components/media/image-picker";
import { CoverImage } from "@/components/posts/cover-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function isSafeHttpsPreviewUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" && !parsed.username && !parsed.password
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}

export function ImageUrlField({
  id,
  label,
  value,
  onChange,
  placeholder = "https://… (paste an image URL or pick one)",
  helperText = "URL only — nothing is uploaded. Paste any direct https photo link or pick a public-domain photo.",
  pickerTitle = "Choose a photo",
  pickerDescription = "Public-domain photographs, linked by URL. Nothing is uploaded — we save the link.",
  defaultQuery = "motorcycle",
  previewAspect = "16/9",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  helperText?: string;
  pickerTitle?: string;
  pickerDescription?: string;
  defaultQuery?: string;
  previewAspect?: "16/9" | "4/3";
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const previewUrl = isSafeHttpsPreviewUrl(value);

  function handlePick(picked: PickedImage) {
    onChange(picked.url);
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPickerOpen(true)}
            className="h-8 gap-1.5"
          >
            <ImagePlus className="size-3.5" aria-hidden="true" />
            <span>Search public photos</span>
          </Button>
          {value.trim() && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange("")}
              className="h-8 gap-1 text-muted-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
              <span>Clear</span>
            </Button>
          )}
        </div>
      </div>

      <Input
        id={id}
        type="url"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-10"
      />

      {previewUrl ? (
        <div
          className={`overflow-hidden rounded-lg border border-border bg-muted ${
            previewAspect === "4/3" ? "aspect-[4/3] max-w-xs" : "aspect-[16/9] max-w-md"
          }`}
        >
          <CoverImage
            src={previewUrl}
            alt="Preview of linked photograph"
            width={800}
            height={previewAspect === "4/3" ? 600 : 450}
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      )}

      <ImagePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={handlePick}
        title={pickerTitle}
        description={pickerDescription}
        defaultQuery={defaultQuery}
      />
    </div>
  );
}
