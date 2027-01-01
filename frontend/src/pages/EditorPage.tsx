
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import * as Y from "yjs";
import { prosemirrorJSONToYDoc } from "@tiptap/y-tiptap";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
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
  Users,
  Lock,
  LockOpen,
} from "lucide-react";

import { documentService, type DocumentAccessRole } from "../services/document.service";
import { astToTiptap } from "../utils/ast-converter";
import {
  SyncDocWebSocketProvider,
  type BlockLock,
  type SyncConnectionStatus,
} from "../services/syncdoc-websocket.provider";
import "./EditorPage.css";

export default function EditorPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [accessRole, setAccessRole] = useState<DocumentAccessRole>("viewer");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [changeVersion, setChangeVersion] = useState(0);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(100);
  const [showOutline, setShowOutline] = useState(true);
  const [showStats, setShowStats] = useState(false);

  const loadedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const changeVersionRef = useRef(0);

  const [syncStatus, setSyncStatus] =
    useState<SyncConnectionStatus>("connecting");
  const [syncError, setSyncError] = useState("");
  const [collaborators, setCollaborators] = useState<
    Array<{ clientId: number; name: string; color: string }>
  >([]);
  const [blockLocks, setBlockLocks] = useState<BlockLock[]>([]);
  const [selectedBlockId, setSelectedBlockId] = useState("");
  const [lockError, setLockError] = useState("");

  const collaboration = useMemo(() => {
    if (!documentId) return null;

    const doc = new Y.Doc();

    const provider = new SyncDocWebSocketProvider(
      documentId,
      doc,
      (status, message) => {
        setSyncStatus(status);

        if (status === "connected") {
          loadedRef.current = true;
          setLoading(false);
          setDirty(false);
          setSyncError("");
        } else if (status === "error") {
          setSyncError(message || "Collaboration connection failed.");
          setError(message || "Collaboration connection failed.");
          setLoading(false);
        } else if (status === "disconnected" && !loadedRef.current) {
          const disconnectMessage = "Connection closed before the document finished loading. Please check the backend server and try again.";
          setSyncError(disconnectMessage);
          setError(disconnectMessage);
          setLoading(false);
        }
      }
    );

    return { doc, provider };
  }, [documentId]);

  const activeProviderRef = useRef(
    collaboration?.provider ?? null
  );
  const mountedRef = useRef(false);

  useEffect(() => {
    const currentProvider = collaboration?.provider ?? null;

    activeProviderRef.current = currentProvider;
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      queueMicrotask(() => {
        const providerChanged =
          activeProviderRef.current !== currentProvider;

        if (!mountedRef.current || providerChanged) {
          currentProvider?.destroy();
        }
      });
    };
  }, [collaboration]);

  const currentUser = useMemo(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("syncdoc_user") || "{}"
      ) as { id?: string; name?: string };
    } catch {
      return {};
    }
  }, []);

  useEffect(() => {
    if (!collaboration) return;

    const { provider } = collaboration;

    const updateCollaborators = () => {
      const states = provider.awareness.getStates();
      const active = Array.from(states.entries()).flatMap(
        ([clientId, state]) => {
          const user = state.user as
            | { name?: unknown; color?: unknown }
            | undefined;

          if (!user || typeof user.name !== "string") return [];

          return [{
            clientId,
            name: user.name,
            color:
              typeof user.color === "string"
                ? user.color
                : "#64748b",
          }];
        }
      );

      setCollaborators(active);
    };

    provider.awareness.on("change", updateCollaborators);
    updateCollaborators();

    const unsubscribeLocks = provider.onLocksChange(setBlockLocks);
    const unsubscribeRejections = provider.onLockRejected((message) => {
      setLockError(message);
    });

    return () => {
      provider.awareness.off("change", updateCollaborators);
      unsubscribeLocks();
      unsubscribeRejections();
    };
  }, [collaboration]);

  const userColor = useMemo(() => {
    const palette = [
      "#2563eb",
      "#7c3aed",
      "#059669",
      "#db2777",
      "#d97706",
      "#0891b2",
    ];

    const identity = currentUser.id || currentUser.name || "syncdoc-user";
    const hash = Array.from(identity).reduce(
      (total, character) => total + character.charCodeAt(0),
      0
    );

    return palette[hash % palette.length];
  }, [currentUser]);

  const editor = useEditor({
    extensions: [
  StarterKit.configure({ link: false, underline: false, undoRedo: false }),
  Image.configure({
    inline: false,
    allowBase64: true,
  }),
  Table.configure({ resizable: true }),
  TableRow,
  TableHeader,
  TableCell,
  TaskList,
  TaskItem.configure({ nested: true }),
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
  ...(collaboration
    ? [
        Collaboration.configure({
          document: collaboration.doc,
        }),
        CollaborationCaret.configure({
          provider: collaboration.provider,
          user: {
            name: currentUser.name || "SyncDoc user",
            color: userColor,
          },
          render: (user) => {
            const element = document.createElement("span");
            element.className = "collaboration-caret-label";
            element.style.backgroundColor =
              typeof user.color === "string" ? user.color : "#2563eb";
            element.textContent =
              typeof user.name === "string" ? user.name : "Collaborator";
            return element;
          },
          selectionRender: (user) => ({
            class: "collaboration-selection",
            style: `background-color: ${
              typeof user.color === "string" ? user.color : "#2563eb"
            }33`,
          }),
        }),
      ]
    : []),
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
        changeVersionRef.current += 1;
        setChangeVersion((version) => version + 1);
        setDirty(true);
      }
    },
    onSelectionUpdate: ({ editor }) => {
      const { $from } = editor.state.selection;
      let blockId = "";

      for (let depth = $from.depth; depth >= 0; depth -= 1) {
        const candidate = $from.node(depth).attrs.id;

        if (typeof candidate === "string" && candidate.trim()) {
          blockId = candidate;
          break;
        }
      }

      setSelectedBlockId(blockId);
      setLockError("");
    },
  });

  // Keep viewer access strictly read-only.
  useEffect(() => {
    editor?.setEditable(accessRole !== "viewer");
  }, [editor, accessRole]);

  // Load document metadata and initialize the shared Yjs document.
  useEffect(() => {
    let cancelled = false;

    async function loadDocument() {
      if (!documentId || !editor || !collaboration) return;

      try {
        setLoading(true);
        setError("");
        setSyncError("");
        loadedRef.current = false;

        const documentData = await documentService.getById(documentId);

        if (cancelled) return;

        setTitle(documentData.title);
        const role = documentData.accessRole ?? "viewer";
        setAccessRole(role);
        collaboration.provider.setReadOnly(role === "viewer");

        // Convert the existing AST into an initial Yjs seed.
        // The server decides whether this seed is accepted or an
        // already-persisted collaborative state is authoritative.
        const seedDoc = prosemirrorJSONToYDoc(
          editor.schema,
          astToTiptap(documentData.nodes ?? []),
          "default"
        );

        const seedState = Y.encodeStateAsUpdate(seedDoc);
        seedDoc.destroy();

        collaboration.provider.connect(seedState);
      } catch (err) {
        if (!cancelled) {
          loadedRef.current = false;
          setLoading(false);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load this document."
          );
        }
      }
    }

    void loadDocument();

    return () => {
      cancelled = true;
    };
  }, [documentId, editor, collaboration]);


  // Save document changes automatically with version tracking.
  useEffect(() => {
    if (
      accessRole === "viewer" ||
      !dirty ||
      saving ||
      !loadedRef.current ||
      !editor ||
      !documentId
    ) {
      return;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(async () => {
      const savedVersion = changeVersionRef.current;

      try {
        setSaving(true);
        setError("");

        await documentService.updateTitle(documentId, title.trim() || "Untitled Document");

        if (changeVersionRef.current === savedVersion) {
          setDirty(false);
        }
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
  }, [dirty, title, editor, documentId, changeVersion, saving, accessRole]);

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
  const addLink = useCallback(() => {
    if (!editor) return;

    const previousUrl = editor.getAttributes("link").href;
    const url = window.prompt("Enter URL", previousUrl || "https://");

    if (url === null) return;

    if (url.trim() === "") {
      editor.chain().focus().unsetLink().run();
      return;
    }

    editor.chain().focus().setLink({ href: url }).run();
  }, [editor]);

  const saveNow = useCallback(async () => {
    if (!documentId || !loadedRef.current || accessRole === "viewer") return;

    const version = changeVersionRef.current;

    try {
      setSaving(true);
      setError("");

      await documentService.updateTitle(documentId, title.trim() || "Untitled Document");

      if (changeVersionRef.current === version) {
        setDirty(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save document.");
    } finally {
      setSaving(false);
    }
  }, [documentId, title, accessRole]);

  function downloadFile(filename: string, content: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    link.click();

    URL.revokeObjectURL(url);
  }

  type ExportNode = {
    type?: string;
    text?: string;
    attrs?: Record<string, unknown>;
    marks?: { type: string }[];
    content?: ExportNode[];
  };

  function insertImage() {
    if (!editor) return;

    const src = window.prompt("Enter image URL:");
    if (!src?.trim()) return;

    try {
      const url = new URL(src.trim());

      if (!["http:", "https:"].includes(url.protocol)) {
        alert("Please enter a valid HTTP or HTTPS image URL.");
        return;
      }

      const alt = window.prompt("Enter image description:", "Document image") ?? "";
      editor.chain().focus().setImage({ src: url.href, alt }).run();
    } catch {
      alert("Please enter a valid image URL.");
    }
  }

  function insertTable() {
    editor?.chain().focus().insertTable({
      rows: 3,
      cols: 3,
      withHeaderRow: true,
    }).run();
  }

  function insertChecklist() {
    editor?.chain().focus().toggleTaskList().run();
  }

  function insertDate() {
    editor?.chain().focus().insertContent(
      new Date().toLocaleDateString()
    ).run();
  }

  function nodeToMarkdown(node: ExportNode): string {
    const children = (node.content ?? []).map(nodeToMarkdown).join("");

    switch (node.type) {
      case "text": {
        let value = node.text ?? "";
        for (const mark of node.marks ?? []) {
          if (mark.type === "bold") value = `**${value}**`;
          if (mark.type === "italic") value = `*${value}*`;
          if (mark.type === "strike") value = `~~${value}~~`;
          if (mark.type === "code") value = `\`${value}\``;
        }
        return value;
      }
      case "heading":
        return `${"#".repeat(Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1))))} ${children}\n\n`;
      case "paragraph":
        return `${children}\n\n`;
      case "blockquote":
        return children.split("\n").map(line => line ? `> ${line}` : ">").join("\n") + "\n\n";
      case "codeBlock":
        return `\`\`\`${String(node.attrs?.language ?? "")}\n${children}\n\`\`\`\n\n`;
      case "bulletList":
      case "orderedList":
      case "taskList":
        return children;
      case "listItem":
        return `- ${children.trim()}\n`;
      case "taskItem":
        return `- [${node.attrs?.checked ? "x" : " "}] ${children.trim()}\n`;
      case "horizontalRule":
        return "---\n\n";
      case "image":
        return `![${String(node.attrs?.alt ?? "")}](${String(node.attrs?.src ?? "")})\n\n`;
      case "table":
        return `${children}\n`;
      case "tableRow":
        return `| ${children} |\n`;
      case "tableCell":
      case "tableHeader":
        return `${children.trim()} | `;
      default:
        return children;
    }
  }

  function exportDocument(format: "html" | "txt" | "md" | "json") {
    if (!editor) return;

    const filename = (title.trim() || "Untitled Document")
      .replace(/[<>:"/\\|?*]/g, "_");

    if (format === "html") {
      const html = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>${filename}</title></head>
<body>${editor.getHTML()}</body>
</html>`;
      downloadFile(`${filename}.html`, html, "text/html;charset=utf-8");
    } else if (format === "txt") {
      downloadFile(`${filename}.txt`, editor.getText(), "text/plain;charset=utf-8");
    } else if (format === "md") {
      const json = editor.getJSON() as ExportNode;
      const markdown = (json.content ?? []).map(nodeToMarkdown).join("").trim();
      downloadFile(`${filename}.md`, markdown, "text/markdown;charset=utf-8");
    } else {
      downloadFile(
        `${filename}.json`,
        JSON.stringify(editor.getJSON(), null, 2),
        "application/json;charset=utf-8"
      );
    }
  }
  const findReplace = useCallback((replaceAll: boolean) => {
    if (!editor) return;

    const search = window.prompt("Find text:");
    if (!search) return;

    const replacement = replaceAll
      ? window.prompt("Replace with:", "")
      : null;

    const matches: { from: number; to: number }[] = [];

    editor.state.doc.descendants((node, pos) => {
      if (!node.isText || !node.text) return;

      let index = 0;
      while ((index = node.text.indexOf(search, index)) !== -1) {
        matches.push({
          from: pos + index,
          to: pos + index + search.length,
        });
        index += search.length;
      }
    });

    if (!matches.length) {
      alert("No matching text found.");
      return;
    }

    if (!replaceAll) {
      editor.commands.setTextSelection(matches[0]);
      editor.commands.focus();
      alert(`Found ${matches.length} match(es).`);
      return;
    }

    const tr = editor.state.tr;

    for (const match of [...matches].reverse()) {
      tr.insertText(replacement ?? "", match.from, match.to);
    }

    editor.view.dispatch(tr);
    editor.commands.focus();
    alert(`Replaced ${matches.length} occurrence(s).`);
  }, [editor]);

  useEffect(() => {
    if (!editor) return;

    const handleShortcuts = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

      const key = event.key.toLowerCase();

      if (key === "s") {
        event.preventDefault();
        void saveNow();
      } else if (key === "f") {
        event.preventDefault();
        findReplace(false);
      } else if (key === "h") {
        event.preventDefault();
        findReplace(true);
      } else if (key === "b") {
        event.preventDefault();
        editor.chain().focus().toggleBold().run();
      } else if (key === "i") {
        event.preventDefault();
        editor.chain().focus().toggleItalic().run();
      } else if (key === "u") {
        event.preventDefault();
        editor.chain().focus().toggleUnderline().run();
      } else if (key === "k") {
        event.preventDefault();
        addLink();
      } else if (key === "p") {
        event.preventDefault();
        window.print();
      } else if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        editor.chain().focus().undo().run();
      } else if (key === "y" || (key === "z" && event.shiftKey)) {
        event.preventDefault();
        editor.chain().focus().redo().run();
      }
    };

    let attachedElement: HTMLElement | null = null;

    const attachShortcuts = () => {
      if (editor.isDestroyed || !editor.isInitialized) return;

      const element = editor.view.dom;
      if (attachedElement === element) return;

      attachedElement?.removeEventListener("keydown", handleShortcuts);
      attachedElement = element;
      element.addEventListener("keydown", handleShortcuts);
    };

    editor.on("create", attachShortcuts);
    attachShortcuts();

    return () => {
      editor.off("create", attachShortcuts);
      attachedElement?.removeEventListener("keydown", handleShortcuts);
    };
  }, [editor, saveNow, findReplace, addLink]);

  function importTextFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !editor) return;

    if (!file.name.toLowerCase().endsWith(".txt")) {
      alert("For now, please upload a .txt file.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const text = String(reader.result ?? "");
      const html = text
        .split(/\r?\n/)
        .map((line) => {
          const escaped = line
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");

          return `<p>${escaped || "<br>"}</p>`;
        })
        .join("");

      editor.commands.setContent(html);
      setTitle(file.name.replace(/\.txt$/i, ""));
      setDirty(true);
    };

    reader.onerror = () => setError("Unable to read the selected file.");
    reader.readAsText(file);
    event.target.value = "";
  }
  const documentText = editor?.getText() ?? "";
  const wordCount = documentText.trim()
    ? documentText.trim().split(/\s+/).length
    : 0;
  const characterCount = documentText.length;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));

  const outlineItems: { level: number; text: string; pos: number }[] = [];

  editor?.state.doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      outlineItems.push({
        level: Number(node.attrs.level ?? 1),
        text: node.textContent || "Untitled heading",
        pos,
      });
    }
  });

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
      <input
        id="syncdoc-import"
        type="file"
        accept=".txt,text/plain"
        hidden
        onChange={importTextFile}
      />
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
            readOnly={accessRole === "viewer"}
            onChange={(event) => {
              setTitle(event.target.value);
              changeVersionRef.current += 1;
              setChangeVersion((version) => version + 1);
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

        <div
          className={`editor-sync-status sync-${syncStatus}`}
          title={syncError || "Document collaboration connection"}
        >
          <span className="editor-sync-indicator" />
          <span>
            {syncStatus === "connected"
              ? "Live collaboration"
              : syncStatus === "connecting"
                ? "Connecting..."
                : syncStatus === "error"
                  ? "Sync error"
                  : "Disconnected"}
          </span>
        </div>

        <div
          className="editor-collaboration-presence"
          title={collaborators.map((user) => user.name).join(", ") || "No active collaborators"}
        >
          <Users size={16} />
          <span>{collaborators.length} online</span>
          <div className="editor-collaborator-avatars">
            {collaborators.slice(0, 4).map((user) => (
              <span
                key={user.clientId}
                className="editor-collaborator-avatar"
                style={{ backgroundColor: user.color }}
                title={user.name}
              >
                {user.name.trim().charAt(0).toUpperCase() || "?"}
              </span>
            ))}
            {collaborators.length > 4 && (
              <span className="editor-collaborator-overflow">
                +{collaborators.length - 4}
              </span>
            )}
          </div>
        </div>

        {(() => {
          const selectedLock = blockLocks.find(
            (item) => item.blockId === selectedBlockId
          );
          const ownsLock =
            Boolean(selectedLock) &&
            Boolean(currentUser.id) &&
            selectedLock?.userId === currentUser.id;
          const lockedByOther = Boolean(selectedLock) && !ownsLock;
          const canRequestLock =
            accessRole !== "viewer" &&
            Boolean(selectedBlockId) &&
            syncStatus === "connected";

          return (
            <div className="editor-block-lock">
              <button
                type="button"
                className="editor-lock-button"
                disabled={!canRequestLock || lockedByOther}
                onClick={() => {
                  if (!collaboration || !selectedBlockId) return;

                  setLockError("");
                  const sent = ownsLock
                    ? collaboration.provider.unlockBlock(selectedBlockId)
                    : collaboration.provider.lockBlock(selectedBlockId);

                  if (!sent) {
                    setLockError("Unable to send the block lock request.");
                  }
                }}
                title={
                  !selectedBlockId
                    ? "Select a document block first"
                    : ownsLock
                      ? "Unlock selected block"
                      : lockedByOther
                        ? "This block is locked by another collaborator"
                        : "Lock selected block"
                }
              >
                {ownsLock ? <LockOpen size={15} /> : <Lock size={15} />}
                <span>
                  {ownsLock
                    ? "Unlock block"
                    : lockedByOther
                      ? "Block locked"
                      : "Lock block"}
                </span>
              </button>
              {selectedLock && (
                <span className="editor-lock-status">
                  {ownsLock ? "Locked by you" : "Held by another user"}
                </span>
              )}
              {lockError && (
                <span className="editor-lock-error" role="status">
                  {lockError}
                </span>
              )}
            </div>
          );
        })()}
      </header>

      <section className="editor-workspace">
        <nav className="editor-menu-bar" aria-label="Editor menus">
          <details className="editor-menu" name="syncdoc-editor-menu">
            <summary>File</summary>
            <div className="editor-menu-dropdown">
              <button type="button" onClick={() => document.getElementById("syncdoc-import")?.click()}>Upload text file (.txt)</button>
              <button type="button" onClick={() => void saveNow()}>Save now (Ctrl+S)</button>
              <button type="button" onClick={() => exportDocument("html")}>Download as HTML</button>
              <button type="button" onClick={() => exportDocument("txt")}>Download as TXT</button>
              <button type="button" onClick={() => exportDocument("md")}>Download as Markdown</button>
              <button type="button" onClick={() => exportDocument("json")}>Download as JSON</button>
              <button type="button" onClick={() => window.print()}>Print / Save as PDF</button>
            </div>
          </details>

          <details className="editor-menu" name="syncdoc-editor-menu">
            <summary>Edit</summary>
            <div className="editor-menu-dropdown">
              <button type="button" onClick={() => editor?.chain().focus().undo().run()}>Undo</button>
              <button type="button" onClick={() => editor?.chain().focus().redo().run()}>Redo</button>
              <button type="button" onClick={() => findReplace(false)}>Find (Ctrl+F)</button>
              <button type="button" onClick={() => findReplace(true)}>Find and replace (Ctrl+H)</button>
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
              <button type="button" onClick={insertImage}>Insert image from URL</button>
              <button type="button" onClick={insertTable}>Insert 3 × 3 table</button>
              <button type="button" onClick={insertChecklist}>Insert checklist</button>
              <button type="button" onClick={insertDate}>Insert current date</button>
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
              <button type="button" onClick={insertChecklist}>Checklist</button>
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

          <button type="button" title="Decrease indent" onClick={() => adjustIndent(-1)}>{"\u2212"}</button>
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

        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: "8px",
          padding: "10px 20px",
          flexWrap: "wrap"
        }}>
          <button type="button" onClick={() => setZoom((value) => Math.max(50, value - 10))}>
            −
          </button>

          <select
            aria-label="Editor zoom"
            title="Editor zoom"
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
          >
            {[75, 90, 100, 125, 150].map((value) => (
              <option key={value} value={value}>{value}%</option>
            ))}
          </select>

          <button type="button" onClick={() => setZoom((value) => Math.min(200, value + 10))}>
            +
          </button>

          <button type="button" onClick={() => setZoom(100)}>
            Reset zoom
          </button>

          <button type="button" onClick={() => setShowOutline((value) => !value)}>
            {showOutline ? "Hide outline" : "Show outline"}
          </button>

          <button type="button" onClick={() => setShowStats((value) => !value)}>
            {showStats ? "Hide statistics" : "Document statistics"}
          </button>
        </div>

        {showOutline && (
          <section style={{
            margin: "0 20px 12px",
            padding: "12px 16px",
            border: "1px solid var(--border-color, #ddd)",
            borderRadius: "8px"
          }}>
            <strong>Document outline</strong>

            {outlineItems.length === 0 ? (
              <p style={{ marginBottom: 0 }}>Add headings to see your document outline.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, marginBottom: 0 }}>
                {outlineItems.map((item, index) => (
                  <li key={`${item.pos}-${index}`} style={{ marginLeft: `${(item.level - 1) * 16}px` }}>
                    <button
                      type="button"
                      onClick={() => {
                        editor?.commands.setTextSelection(item.pos);
                        editor?.commands.focus();
                        editor?.commands.scrollIntoView();
                      }}
                      style={{
                        border: 0,
                        background: "transparent",
                        cursor: "pointer",
                        padding: "5px 0",
                        textAlign: "left"
                      }}
                    >
                      {item.text}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {showStats && (
          <section style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "24px",
            margin: "0 20px 12px",
            padding: "14px 16px",
            border: "1px solid var(--border-color, #ddd)",
            borderRadius: "8px"
          }}>
            <span><strong>Words:</strong> {wordCount}</span>
            <span><strong>Characters:</strong> {characterCount}</span>
            <span><strong>Reading time:</strong> {readingMinutes} min</span>
          </section>
        )}

        <div className="editor-document-area">
          <div className="editor-paper" style={{ transform: `scale(${zoom / 100})`, transformOrigin: "top center", width: `${10000 / zoom}%` }}>
            <EditorContent editor={editor} />
          </div>
        </div>
      </section>
    </main>
  );
}
