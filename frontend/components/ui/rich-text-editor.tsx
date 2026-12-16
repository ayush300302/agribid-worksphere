"use client";

import { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { EditorContent, useEditor } from "@tiptap/react";
import Placeholder from "@tiptap/extension-placeholder";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Code,
  Code2,
  Heading2,
  Heading3,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Redo,
  Strikethrough,
  Unlink,
  Undo,
} from "lucide-react";

const HTML_TAG_REGEX = /<[a-z][\s\S]*>/i;

const ALLOWED_HTML_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "code",
  "pre",
  "blockquote",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "a",
];

const ALLOWED_HTML_ATTR = ["href", "target", "rel"];

export function stripHtmlToPlainText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/\s+/g, " ")
    .trim();
}

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  minHeightClass?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write a detailed description...",
  disabled = false,
  minHeightClass = "min-h-[120px]",
}: RichTextEditorProps) {
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: {
            rel: "noopener noreferrer nofollow",
            target: "_blank",
          },
        },
      }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class: `tiptap prose-sm max-w-none px-3 py-2.5 text-sm text-gray-900 outline-none focus:outline-none ${minHeightClass} [&_p]:mb-1.5 [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-gray-900 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-gray-900 [&_blockquote]:border-l-2 [&_blockquote]:border-green-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_code]:rounded [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_pre]:my-1.5 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-gray-900 [&_pre]:p-2.5 [&_pre]:text-xs [&_pre]:text-gray-100 [&_a]:text-[#14532D] [&_a]:underline`,
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const nextValue = currentEditor.isEmpty ? "" : currentEditor.getHTML();
      onChange(nextValue);
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor) return;
    const normalizedProp = value || "";
    const currentHtml = editor.isEmpty ? "" : editor.getHTML();
    if (normalizedProp !== currentHtml) {
      editor.commands.setContent(normalizedProp, { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div
        className={`rounded-lg border border-gray-200 bg-gray-50/50 px-3 py-2.5 text-sm text-gray-400 ${minHeightClass}`}
      >
        Loading editor...
      </div>
    );
  }

  function applyLink() {
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
    } else {
      const safeHref = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: safeHref })
        .run();
    }
    setLinkUrl("");
    setShowLinkInput(false);
  }

  const toolBtn = (active: boolean) =>
    `rounded p-1.5 transition-colors disabled:opacity-40 ${
      active
        ? "bg-[#14532D] text-white"
        : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
    }`;

  return (
    <div
      className={`overflow-hidden rounded-lg border border-gray-200 bg-white focus-within:border-[#14532D] focus-within:ring-2 focus-within:ring-green-100 ${
        disabled ? "bg-gray-50 opacity-75" : ""
      }`}
    >
      {/* Formatting Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 border-b border-gray-200 bg-gray-50/80 px-2 py-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          title="Heading 2"
          className={toolBtn(editor.isActive("heading", { level: 2 }))}
        >
          <Heading2 size={14} />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          title="Heading 3"
          className={toolBtn(editor.isActive("heading", { level: 3 }))}
        >
          <Heading3 size={14} />
        </button>

        <span className="mx-1 h-4 w-px bg-gray-200" />

        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Bold"
          className={toolBtn(editor.isActive("bold"))}
        >
          <Bold size={14} />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Italic"
          className={toolBtn(editor.isActive("italic"))}
        >
          <Italic size={14} />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          title="Strikethrough"
          className={toolBtn(editor.isActive("strike"))}
        >
          <Strikethrough size={14} />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleCode().run()}
          title="Inline Code"
          className={toolBtn(editor.isActive("code"))}
        >
          <Code size={14} />
        </button>

        <span className="mx-1 h-4 w-px bg-gray-200" />

        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="Bullet List"
          className={toolBtn(editor.isActive("bulletList"))}
        >
          <List size={14} />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="Numbered List"
          className={toolBtn(editor.isActive("orderedList"))}
        >
          <ListOrdered size={14} />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          title="Blockquote"
          className={toolBtn(editor.isActive("blockquote"))}
        >
          <Quote size={14} />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          title="Code Block"
          className={toolBtn(editor.isActive("codeBlock"))}
        >
          <Code2 size={14} />
        </button>

        <span className="mx-1 h-4 w-px bg-gray-200" />

        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            const currentHref = editor.getAttributes("link").href as
              | string
              | undefined;
            setLinkUrl(currentHref || "");
            setShowLinkInput((prev) => !prev);
          }}
          title="Insert Link"
          className={toolBtn(editor.isActive("link") || showLinkInput)}
        >
          <LinkIcon size={14} />
        </button>
        {editor.isActive("link") && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => editor.chain().focus().unsetLink().run()}
            title="Remove Link"
            className={toolBtn(false)}
          >
            <Unlink size={14} />
          </button>
        )}

        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            disabled={disabled || !editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
            title="Undo"
            className={toolBtn(false)}
          >
            <Undo size={14} />
          </button>
          <button
            type="button"
            disabled={disabled || !editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
            title="Redo"
            className={toolBtn(false)}
          >
            <Redo size={14} />
          </button>
        </div>
      </div>

      {/* Inline URL Popover Bar */}
      {showLinkInput && !disabled && (
        <div className="flex items-center gap-2 border-b border-gray-200 bg-green-50/40 px-2.5 py-1.5">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
            }}
            placeholder="https://example.com"
            className="flex-1 rounded border border-gray-200 bg-white px-2.5 py-1 text-xs outline-none focus:border-[#14532D]"
          />
          <button
            type="button"
            onClick={applyLink}
            className="rounded bg-[#14532D] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#166534]"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => {
              setShowLinkInput(false);
              setLinkUrl("");
            }}
            className="rounded border border-gray-200 bg-white px-2 py-1 text-xs text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
      )}

      <EditorContent editor={editor} />
    </div>
  );
}

interface RichTextViewerProps {
  content: string | null | undefined;
  emptyText?: string;
  className?: string;
}

export function RichTextViewer({
  content,
  emptyText = "No description provided.",
  className = "",
}: RichTextViewerProps) {
  const trimmed = content?.trim() ?? "";

  if (!trimmed) {
    return (
      <p className={`text-sm italic text-gray-400 ${className}`}>{emptyText}</p>
    );
  }

  const isHtml = HTML_TAG_REGEX.test(trimmed);
  if (!isHtml || typeof window === "undefined") {
    return (
      <p
        className={`whitespace-pre-wrap text-sm leading-relaxed text-gray-700 ${className}`}
      >
        {isHtml ? stripHtmlToPlainText(trimmed) : trimmed}
      </p>
    );
  }

  const sanitized = DOMPurify.sanitize(trimmed, {
    ALLOWED_TAGS: ALLOWED_HTML_TAGS,
    ALLOWED_ATTR: ALLOWED_HTML_ATTR,
  });

  return (
    <div
      className={`text-sm leading-relaxed text-gray-700 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_h2]:mt-2 [&_h2]:mb-1 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-gray-900 [&_h3]:mt-2 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-gray-900 [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-green-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_code]:rounded [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-gray-900 [&_pre]:p-3 [&_pre]:text-xs [&_pre]:text-gray-100 [&_a]:text-[#14532D] [&_a]:underline ${className}`}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
}
