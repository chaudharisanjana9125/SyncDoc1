
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import { TextStyle } from "@tiptap/extension-text-style";
import FontFamily from "@tiptap/extension-font-family";
import Color from "@tiptap/extension-color";
import { FontSize, LineHeight } from "@tiptap/extension-text-style";
import EditorFormatting from "../utils/editor-formatting";
import {
  ArrowLeft,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Code,
  Save,
  LoaderCircle,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Strikethrough,
  Highlighter,
  Paintbrush,
} from "lucide-react";

import { documentService } from "../services/document.service";
import { astToTiptap, tiptapToAST } from "../utils/ast-converter";
import "./EditorPage.css";

export default function EditorPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");

  const loadedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const editor = useEditor({
    extensions: [
  StarterKit,
  TextStyle,
  FontSize.configure({ types: ["textStyle"] }),
  LineHeight.configure({ types: ["paragraph", "heading"] }),
  EditorFormatting,
  FontFamily,
  Color,
  Highlight.configure({ multicolor: true }),
  Underline,
  Link.configure({
    openOnClick: false,
    autolink: true,
  }),
  TextAlign.configure({
    types: ["heading", "paragraph"],
    alignments: ["left", "center", "right", "justify"],
  }),
],
    content: "",
    editorProps: {
      attributes: {
        class: "document-editor-content",
        spellcheck: "true",
      },
    },
    onUpdate: () => {
      if (loadedRef.current) {
        setDirty(true);
      }
    },
  });

  // Load the selected document from the backend.
  useEffect(() => {
    let cancelled = false;

    async function loadDocument() {
      if (!documentId || !editor) return;

      try {
        setLoading(true);
        setError("");

        const document = await documentService.getById(documentId);

        if (cancelled) return;

        setTitle(document.title);
        editor.commands.setContent(
          astToTiptap(document.nodes ?? []),
          { emitUpdate: false }
        );

        loadedRef.current = true;
        setDirty(false);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load this document."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDocument();

    return () => {
      cancelled = true;
    };
  }, [documentId, editor]);

  // Save document changes automatically.
  useEffect(() => {
    if (!dirty || !loadedRef.current || !editor || !documentId) {
      return;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(async () => {
      try {
        setSaving(true);
        setError("");

        await documentService.update(documentId, {
          title: title.trim() || "Untitled Document",
          nodes: tiptapToAST(editor.getJSON()),
        });

        setDirty(false);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to save document."
        );
      } finally {
        setSaving(false);
      }
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [dirty, title, editor, documentId]);

  function adjustIndent(change: number) {
    if (!editor) return;

    const nodeType = editor.isActive("heading") ? "heading" : "paragraph";
    const currentIndent = Number(editor.getAttributes(nodeType).indent ?? 0);
    const nextIndent = Math.max(0, Math.min(8, currentIndent + change));

    editor.chain().focus().updateAttributes(nodeType, {
      indent: nextIndent,
    }).run();
  }

  function applyParagraphStyle(value: string) {
    if (!editor) return;

    if (value.startsWith("heading-")) {
      const level = Number(value.replace("heading-", ""));
      editor.chain().focus().toggleHeading({
        level: level as 1 | 2 | 3 | 4 | 5 | 6,
      }).run();
      return;
    }

    editor.chain().focus().setParagraph().updateAttributes("paragraph", {
      paragraphStyle: value,
    }).run();
  }
  function addLink() {
    if (!editor) return;

    const previousUrl = editor.getAttributes("link").href;
    const url = window.prompt("Enter URL", previousUrl || "https://");

    if (url === null) return;

    if (url.trim() === "") {
      editor.chain().focus().unsetLink().run();
      return;
    }

    editor.chain().focus().setLink({ href: url }).run();
  }

  if (loading) {
    return (
      <div className="editor-loading">
        <LoaderCircle className="spin-icon" size={24} />
        <p>Loading document...</p>
      </div>
    );
  }

  if (error && !editor) {
    return <div className="editor-error">{error}</div>;
  }

  return (
    <main className="editor-page">
      <header className="editor-header">
        <button
  className="editor-back-button"
  onClick={() => navigate("/dashboard")}
  title="Back to dashboard"
>
  <ArrowLeft size={19} />
</button>
        <div className="editor-document-info">
          <span className="editor-brand">SyncDoc</span>
          <span className="editor-separator">/</span>

          <input
            className="editor-title-input"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setDirty(true);
            }}
            placeholder="Untitled Document"
          />
        </div>

        <div className="editor-save-status">
          {saving ? (
            <>
              <LoaderCircle size={15} className="spin-icon" />
              <span>Saving...</span>
            </>
          ) : dirty ? (
            <span>Unsaved changes</span>
          ) : (
            <>
              <Save size={15} />
              <span>All changes saved</span>
            </>
          )}
        </div>
      </header>

      <section className="editor-workspace">
        <nav className="editor-menu-bar" aria-label="Editor menus">
          <details className="editor-menu" name="syncdoc-editor-menu">
            <summary>File</summary>
            <div className="editor-menu-dropdown">
              <button type="button" onClick={() => window.print()}>Print document</button>
            </div>
          </details>

          <details className="editor-menu" name="syncdoc-editor-menu">
            <summary>Edit</summary>
            <div className="editor-menu-dropdown">
              <button type="button" onClick={() => editor?.chain().focus().undo().run()}>Undo</button>
              <button type="button" onClick={() => editor?.chain().focus().redo().run()}>Redo</button>
            </div>
          </details>

          <details className="editor-menu" name="syncdoc-editor-menu">
            <summary>View</summary>
            <div className="editor-menu-dropdown">
              <button
                type="button"
                onClick={() => {
                  if (document.fullscreenElement) {
                    void document.exitFullscreen();
                  } else {
                    void document.documentElement.requestFullscreen();
                  }
                }}
              >
                Toggle full screen
              </button>
            </div>
          </details>

          <details className="editor-menu" name="syncdoc-editor-menu">
            <summary>Insert</summary>
            <div className="editor-menu-dropdown">
              <button type="button" onClick={() => editor?.chain().focus().setHorizontalRule().run()}>
                Horizontal line
              </button>
            </div>
          </details>

          <details className="editor-menu" name="syncdoc-editor-menu">
            <summary>Format</summary>
            <div className="editor-menu-dropdown">
              <button type="button" onClick={() => editor?.chain().focus().setParagraph().run()}>Normal text</button>
              <button type="button" onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}>Heading 1</button>
              <button type="button" onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>Heading 2</button>
              <button type="button" onClick={() => editor?.chain().focus().toggleBulletList().run()}>Bulleted list</button>
              <button type="button" onClick={() => editor?.chain().focus().toggleOrderedList().run()}>Numbered list</button>
            </div>
          </details>

          <details className="editor-menu" name="syncdoc-editor-menu">
            <summary>Tools</summary>
            <div className="editor-menu-dropdown">
              <button
                type="button"
                onClick={() => {
                  const text = editor?.getText() ?? "";
                  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
                  alert(`Words: ${words}\nCharacters: ${text.length}`);
                }}
              >
                Word count
              </button>
            </div>
          </details>

          <details className="editor-menu" name="syncdoc-editor-menu">
            <summary>Help</summary>
            <div className="editor-menu-dropdown">
              <button type="button" onClick={() => alert("SyncDoc editor: use the toolbar and menus to format your document. Changes are saved automatically.")}>
                About this editor
              </button>
            </div>
          </details>
        </nav>

        <div className="editor-toolbar">
          <select
            className="editor-font-family"
            title="Font family"
            aria-label="Font family"
            defaultValue="Arial"
            onChange={(event) =>
              editor?.chain().focus().setFontFamily(event.target.value).run()
            }
          >
            <option value="Arial">Arial</option>
            <option value="Georgia">Georgia</option>
            <option value="Times New Roman">Times New Roman</option>
            <option value="Verdana">Verdana</option>
            <option value="Courier New">Courier New</option>
            <option value="Trebuchet MS">Trebuchet MS</option>
          </select>

          <select
            className="editor-format-select"
            aria-label="Font size"
            title="Font size"
            defaultValue="16px"
            onChange={(event) => editor?.chain().focus().setFontSize(event.target.value).run()}
          >
            {["8px", "9px", "10px", "11px", "12px", "14px", "16px", "18px", "24px", "36px"].map((size) => (
              <option key={size} value={size}>{size.replace("px", "")}</option>
            ))}
          </select>

          <select
            className="editor-format-select"
            aria-label="Paragraph style"
            title="Paragraph style"
            defaultValue="normal"
            onChange={(event) => applyParagraphStyle(event.target.value)}
          >
            <option value="normal">Normal text</option>
            <option value="title">Title</option>
            <option value="subtitle">Subtitle</option>
            {[1, 2, 3, 4, 5, 6].map((level) => (
              <option key={level} value={`heading-${level}`}>Heading {level}</option>
            ))}
          </select>

          <select
            className="editor-format-select"
            aria-label="Line spacing"
            title="Line spacing"
            defaultValue="1.5"
            onChange={(event) => editor?.chain().focus().setLineHeight(event.target.value).run()}
          >
            <option value="1">1.0</option>
            <option value="1.15">1.15</option>
            <option value="1.5">1.5</option>
            <option value="2">2.0</option>
          </select>

          <button type="button" title="Decrease indent" onClick={() => adjustIndent(-1)}>−</button>
          <button type="button" title="Increase indent" onClick={() => adjustIndent(1)}>+</button>

          <span className="toolbar-divider" />
          <button
            title="Bold"
            onClick={() => editor?.chain().focus().toggleBold().run()}
            className={editor?.isActive("bold") ? "active" : ""}
          >
            <Bold size={17} />
          </button>

          <button
            title="Italic"
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            className={editor?.isActive("italic") ? "active" : ""}
          >
            <Italic size={17} />
          </button>

          <button
            title="Underline"
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
            className={editor?.isActive("underline") ? "active" : ""}
          >
            <UnderlineIcon size={17} />
          </button>

          <button
            title="Strikethrough"
            onClick={() => editor?.chain().focus().toggleStrike().run()}
            className={editor?.isActive("strike") ? "active" : ""}
          >
            <Strikethrough size={17} />
          </button>

          <label className="editor-color-control" title="Text color">
            <Paintbrush size={17} />
            <input type="color" aria-label="Choose text color" defaultValue="#000000"
              onChange={(event) => editor?.chain().focus().setColor(event.target.value).run()}
            />
          </label>

          <label className="editor-color-control" title="Highlight color">
            <Highlighter size={17} />
            <input type="color" aria-label="Choose highlight color" defaultValue="#FFFF00"
              onChange={(event) => editor?.chain().focus().setHighlight({ color: event.target.value }).run()}
            />
          </label>

          <button
            type="button"
            title="Clear formatting"
            onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
          >
            <Paintbrush size={17} />
          </button>

          <span className="toolbar-divider" />
          <button
            title="Align left"
            onClick={() => editor?.chain().focus().setTextAlign("left").run()}
            className={editor?.isActive({ textAlign: "left" }) ? "active" : ""}
          >
            <AlignLeft size={17} />
          </button>

          <button
            title="Align center"
            onClick={() => editor?.chain().focus().setTextAlign("center").run()}
            className={editor?.isActive({ textAlign: "center" }) ? "active" : ""}
          >
            <AlignCenter size={17} />
          </button>

          <button
            title="Align right"
            onClick={() => editor?.chain().focus().setTextAlign("right").run()}
            className={editor?.isActive({ textAlign: "right" }) ? "active" : ""}
          >
            <AlignRight size={17} />
          </button>

          <button
            title="Justify"
            onClick={() => editor?.chain().focus().setTextAlign("justify").run()}
            className={editor?.isActive({ textAlign: "justify" }) ? "active" : ""}
          >
            <AlignJustify size={17} />
          </button>

          <span className="toolbar-divider" />

          <button
            title="Heading 1"
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 1 }).run()
            }
            className={editor?.isActive("heading", { level: 1 }) ? "active" : ""}
          >
            <Heading1 size={18} />
          </button>

          <button
            title="Heading 2"
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 2 }).run()
            }
            className={editor?.isActive("heading", { level: 2 }) ? "active" : ""}
          >
            <Heading2 size={18} />
          </button>

          <span className="toolbar-divider" />

          <button
            title="Bullet list"
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            className={editor?.isActive("bulletList") ? "active" : ""}
          >
            <List size={18} />
          </button>

          <button
            title="Numbered list"
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            className={editor?.isActive("orderedList") ? "active" : ""}
          >
            <ListOrdered size={18} />
          </button>

          <span className="toolbar-divider" />

          <button
            title="Quote"
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            className={editor?.isActive("blockquote") ? "active" : ""}
          >
            <Quote size={17} />
          </button>

          <button
            title="Code block"
            onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
            className={editor?.isActive("codeBlock") ? "active" : ""}
          >
            <Code size={17} />
          </button>

          <button title="Insert link" onClick={addLink}>
            <span className="link-toolbar-label">Link</span>
          </button>
        </div>

        {error && <div className="editor-error-banner">{error}</div>}

        <div className="editor-document-area">
          <div className="editor-paper">
            <EditorContent editor={editor} />
          </div>
        </div>
      </section>
    </main>
  );
}
