"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ImagePicker, type PickedImage } from "@/components/media/image-picker";
import { ImageUrlField } from "@/components/media/image-url-field";
import { Avatar } from "@/components/user/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAppDispatch } from "@/hooks/use-viewer";
import { VIEWER_UPDATED } from "@/lib/viewer-events";
import { refreshViewer } from "@/store/viewer-slice";

type ProfileUser = {
  handle: string;
  displayName: string;
  bio: string | null;
  bikeFlair: string | null;
  ridingArea: string | null;
  avatarUrl: string | null;
  bikeImageUrl: string | null;
};

type ApiBody = {
  message?: string;
  issues?: string[];
  user?: ProfileUser;
};

export function ProfileForm({ user }: { user: ProfileUser }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio ?? "");
  const [bikeFlair, setBikeFlair] = useState(user.bikeFlair ?? "");
  const [ridingArea, setRidingArea] = useState(user.ridingArea ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? "");
  const [bikeImageUrl, setBikeImageUrl] = useState(user.bikeImageUrl ?? "");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function save() {
    setSaving(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          bio,
          bikeFlair,
          ridingArea,
          ...(avatarUrl.trim() ? { avatarUrl: avatarUrl.trim() } : { avatarUrl: "" }),
          ...(bikeImageUrl.trim()
            ? { bikeImageUrl: bikeImageUrl.trim() }
            : { bikeImageUrl: "" }),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as ApiBody;
      if (!response.ok || !data.user) {
        setError(data.issues?.join(". ") ?? data.message ?? "The profile could not be saved");
        return;
      }
      setDisplayName(data.user.displayName);
      setBio(data.user.bio ?? "");
      setBikeFlair(data.user.bikeFlair ?? "");
      setRidingArea(data.user.ridingArea ?? "");
      setAvatarUrl(data.user.avatarUrl ?? "");
      setBikeImageUrl(data.user.bikeImageUrl ?? "");
      setStatus("Saved");
      void dispatch(refreshViewer());
      window.dispatchEvent(new Event(VIEWER_UPDATED));
      router.refresh();
    } catch {
      setError("The network dropped the save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function usePickedImage(image: PickedImage) {
    setAvatarUrl(image.url);
    setStatus("");
  }

  return (
    <>
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="flex flex-wrap items-center gap-5 rounded-xl border bg-card p-5">
          <Avatar
            name={displayName || user.handle}
            handle={user.handle}
            src={avatarUrl}
            size="2xl"
            ring
            animate="always"
          />
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="h-10" onClick={() => setPickerOpen(true)}>
                Search public photos
              </Button>
              {avatarUrl && (
                <Button type="button" variant="ghost" className="h-10" onClick={() => setAvatarUrl("")}>
                  Remove photo
                </Button>
              )}
            </div>
            <p className="max-w-md text-xs text-muted-foreground">
              No photo? Your blobatar is generated from your handle and animates wherever
              it appears. A photo only changes the picture, not the person behind it.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="avatarUrl">Photo URL</Label>
          <Input
            id="avatarUrl"
            className="h-11"
            value={avatarUrl}
            onChange={(event) => setAvatarUrl(event.target.value)}
            placeholder="https://… (or pick a public-domain photo above)"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="displayName">Display name</Label>
            <span className="text-xs text-muted-foreground">{displayName.trim().length}/60</span>
          </div>
          <Input
            id="displayName"
            className="h-11"
            value={displayName}
            maxLength={60}
            required
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="bikeFlair">Motorcycle flair</Label>
              <span className="text-xs text-muted-foreground">{bikeFlair.trim().length}/60</span>
            </div>
            <Input
              id="bikeFlair"
              className="h-11"
              value={bikeFlair}
              maxLength={60}
              onChange={(event) => setBikeFlair(event.target.value)}
              placeholder="e.g. 2024 Himalayan 450"
            />
            <p className="text-xs text-muted-foreground">
              Shown beside your name on posts, comments and workshop reviews.
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="ridingArea">Bengaluru area (optional)</Label>
              <span className="text-xs text-muted-foreground">{ridingArea.trim().length}/40</span>
            </div>
            <Input
              id="ridingArea"
              className="h-11"
              value={ridingArea}
              maxLength={40}
              onChange={(event) => setRidingArea(event.target.value)}
              placeholder="e.g. Indiranagar / Jayanagar"
            />
          </div>
        </div>

        <ImageUrlField
          id="bikeImageUrl"
          label="Bike or garage photo URL (optional)"
          value={bikeImageUrl}
          onChange={setBikeImageUrl}
          placeholder="https://… (show your motorcycle or home garage on your public profile)"
          pickerTitle="Choose a motorcycle photo"
          defaultQuery="motorcycle parked"
          previewAspect="16/9"
        />

        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="bio">Bio</Label>
            <span className="text-xs text-muted-foreground">{bio.trim().length}/600</span>
          </div>
          <Textarea
            id="bio"
            rows={4}
            maxLength={600}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            placeholder="What you ride, where you ride, and the kind of ride reports you write."
          />
        </div>

        <div className="space-y-2">
          <Label>Handle</Label>
          <p className="text-sm text-muted-foreground">
            @{user.handle} — permanent, because it is the address of your published posts.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
            {error}
          </p>
        )}
        {status && !error && (
          <p role="status" className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm">
            {status}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" className="h-11" disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </Button>
          <Button asChild variant="outline" className="h-11">
            <Link href={`/writers/${user.handle}`}>View public profile</Link>
          </Button>
        </div>
      </form>

      <ImagePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={usePickedImage}
        title="Choose a profile photo"
        description="Public-domain portraits and riding photographs. Picking one stores its link — nothing is uploaded to this site."
        defaultQuery="motorcycle rider portrait"
      />
    </>
  );
}
