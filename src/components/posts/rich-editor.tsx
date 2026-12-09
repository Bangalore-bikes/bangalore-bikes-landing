"use client";

import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Code2,
  Heading2,
  Heading3,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  SquareCode,
  Strikethrough,
  Undo2,
  Unlink,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ImagePicker, type PickedImage } from "@/components/media/image-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type RichEditorProps = {
  /** Markdown source. The editor reads and writes markdown, not HTML. */
  value: string;
  onChange: (markdown: string) => void;
  onReady?: (editor: Editor | null) => void;
  placeholder?: string;
  disabled?: boolean;
  defaultQuery?: string;
};

function normalizeLink(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed;
  if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(trimmed)) return `mailto:${trimmed}`;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

function ToolButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40",
        active && "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground dark:bg-dixie dark:text-black dark:hover:bg-dixie",
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span aria-hidden="true" className="mx-1 h-6 w-px bg-border" />;
}

export function RichEditor({
  value,
  onChange,
  onReady,
  placeholder = "Start with where you rolled out, who was there, and what the road did.",
  disabled = false,
  defaultQuery = "",
}: RichEditorProps) {
  const lastEmitted = useRef(value);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    content: value,
    contentType: "markdown",
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        underline: false,
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: {
            rel: "noopener nofollow ugc",
            target: "_blank",
          },
        },
        codeBlock: {
          HTMLAttributes: { class: "post-code-block" },
        },
      }),
      Image.configure({ inline: false, allowBase64: false }),
      Placeholder.configure({ placeholder }),
      Markdown.configure({ indentation: { style: "space", size: 2 } }),
    ],
    editorProps: {
      attributes: {
        id: "body",
        class: "post-body min-h-[24rem] px-5 py-5 focus:outline-none",
        "aria-label": "Post body",
      },
    },
    onUpdate: ({ editor: instance }) => {
      const markdown = instance.getMarkdown();
      lastEmitted.current = markdown;
      onChange(markdown);
    },
  });

  useEffect(() => {
    onReady?.(editor ?? null);
  }, [editor, onReady]);

  useEffect(() => {
    if (!editor) return;
    if (value === lastEmitted.current) return;
    lastEmitted.current = value;
    editor.commands.setContent(value ?? "", {
      contentType: "markdown",
      emitUpdate: false,
    });
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [disabled, editor]);

  if (!editor) {
    return (
      <div className="min-h-72 animate-pulse rounded-xl border bg-muted/40" aria-hidden="true" />
    );
  }

  function applyLink() {
    const href = normalizeLink(linkUrl);
    if (!href) return;
    editor!
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href })
      .run();
    setLinkOpen(false);
    setLinkUrl("");
  }

  function removeLink() {
    editor!.chain().focus().extendMarkRange("link").unsetLink().run();
  }

  function insertImage(image: PickedImage) {
    const alt = image.alt || "Ride photograph";
    const nodes: Array<Record<string, unknown>> = [
      { type: "image", attrs: { src: image.url, alt, title: alt } },
    ];
    if (image.credit) {
      nodes.push({
        type: "paragraph",
        content: [
          { type: "text", text: image.credit, marks: [{ type: "italic" }] },
        ],
      });
    }
    nodes.push({ type: "paragraph" });
    editor!.chain().focus().insertContent(nodes).run();
  }

  return (
    <div className="rounded-xl border bg-card">
      <div className="sticky top-16 z-10 flex flex-wrap items-center gap-0.5 rounded-t-xl border-b bg-card/95 px-2 py-1.5 backdrop-blur">
        <ToolButton
          label="Undo"
          disabled={!editor.can().chain().focus().undo().run()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo2 className="size-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Redo"
          disabled={!editor.can().chain().focus().redo().run()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo2 className="size-4" aria-hidden="true" />
        </ToolButton>

        <Divider />

        <ToolButton
          label="Heading"
          active={editor.isActive("heading", { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="size-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Subheading"
          active={editor.isActive("heading", { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 className="size-4" aria-hidden="true" />
        </ToolButton>

        <Divider />

        <ToolButton
          label="Bold"
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="size-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Italic"
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="size-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Strikethrough"
          active={editor.isActive("strike")}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="size-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Inline code"
          active={editor.isActive("code")}
          onClick={() => editor.chain().focus().toggleCode().run()}
        >
          <Code2 className="size-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Code block"
          active={editor.isActive("codeBlock")}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        >
          <SquareCode className="size-4" aria-hidden="true" />
        </ToolButton>

        <Divider />

        <ToolButton
          label="Bulleted list"
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="size-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Numbered list"
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="size-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Quote"
          active={editor.isActive("blockquote")}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="size-4" aria-hidden="true" />
        </ToolButton>

        <Divider />

        <ToolButton
          label="Link"
          active={editor.isActive("link")}
          onClick={() => {
            const current = editor.getAttributes("link").href as string | undefined;
            setLinkUrl(current ?? "");
            setLinkOpen(true);
          }}
        >
          <Link2 className="size-4" aria-hidden="true" />
        </ToolButton>
        {editor.isActive("link") && (
          <ToolButton label="Remove link" onClick={removeLink}>
            <Unlink className="size-4" aria-hidden="true" />
          </ToolButton>
        )}
        <ToolButton label="Insert photo" onClick={() => setPickerOpen(true)}>
          <ImageIcon className="size-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Divider"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
        >
          <Minus className="size-4" aria-hidden="true" />
        </ToolButton>
      </div>

      <EditorContent editor={editor} />

      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add a link</DialogTitle>
            <DialogDescription>
              Paste an address. Links open in a new tab and are marked as community content.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyLink();
            }}
            className="space-y-3"
          >
            <Input
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              placeholder="https://… or someone@example.com"
              aria-label="Link address"
              autoFocus
            />
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setLinkOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!normalizeLink(linkUrl)}>
                Add link
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ImagePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={insertImage}
        title="Insert a photo"
        description="Public-domain photographs, inserted by link. A caption is added under the photo when the photographer is known."
        defaultQuery={defaultQuery}
      />
    </div>
  );
}
