import type { JSONContent } from "@tiptap/core";
import type {
  ASTNode,
  ASTMark,
  ASTTextSegment,
} from "../services/document.service";

const createId = () => crypto.randomUUID();

function getNodeId(node: JSONContent): string {
  const id = node.attrs?.id;
  return typeof id === "string" && id.trim() ? id : createId();
}

function getText(node: JSONContent): string {
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(getText).join("");
}

function tiptapMarksToAST(marks: JSONContent["marks"]): ASTMark[] {
  return (marks ?? []).flatMap((mark): ASTMark[] => {
    switch (mark.type) {
      case "bold":
      case "italic":
      case "underline":
      case "strike":
        return [{ type: mark.type }];

      case "textStyle":
        return [{
          type: "textStyle",
          attrs: {
            ...(mark.attrs?.color ? { color: String(mark.attrs.color) } : {}),
            ...(mark.attrs?.fontFamily ? { fontFamily: String(mark.attrs.fontFamily) } : {}),
            ...(mark.attrs?.fontSize ? { fontSize: String(mark.attrs.fontSize) } : {}),
          },
        }];

      case "highlight":
        return [{
          type: "highlight",
          attrs: {
            ...(mark.attrs?.color ? { color: String(mark.attrs.color) } : {}),
            ...(mark.attrs?.backgroundColor
              ? { backgroundColor: String(mark.attrs.backgroundColor) }
              : {}),
          },
        }];

      case "link":
        return [{
          type: "link",
          attrs: {
            ...(mark.attrs?.href ? { href: String(mark.attrs.href) } : {}),
            ...(mark.attrs?.target ? { target: String(mark.attrs.target) } : {}),
            ...(mark.attrs?.rel ? { rel: String(mark.attrs.rel) } : {}),
          },
        }];

      default:
        return [];
    }
  });
}

function getSegments(node: JSONContent): ASTTextSegment[] {
  if (node.type === "text") {
    return [{
      text: node.text ?? "",
      marks: tiptapMarksToAST(node.marks),
    }];
  }

  return (node.content ?? []).flatMap(getSegments);
}

function getNodeTextData(node: JSONContent) {
  const alignment = node.attrs?.textAlign;
  const indent = Number(node.attrs?.indent ?? 0);
  const paragraphStyle = node.attrs?.paragraphStyle;
  const lineHeight = node.attrs?.lineHeight;

  return {
    text: getText(node),
    segments: getSegments(node),
    ...(alignment && ["left", "center", "right", "justify"].includes(String(alignment))
      ? { alignment: alignment as "left" | "center" | "right" | "justify" }
      : {}),
    ...(indent > 0 ? { indent } : {}),
    ...(paragraphStyle && paragraphStyle !== "normal"
      ? { paragraphStyle: paragraphStyle as "normal" | "title" | "subtitle" }
      : {}),
    ...(lineHeight ? { lineHeight: String(lineHeight) } : {}),
  };
}

function astMarksToTiptap(marks?: ASTMark[]): NonNullable<JSONContent["marks"]> {
  return (marks ?? []).map((mark) => {
    switch (mark.type) {
      case "textStyle":
        return {
          type: "textStyle",
          attrs: {
            color: mark.attrs?.color ?? null,
            fontFamily: mark.attrs?.fontFamily ?? null,
            fontSize: mark.attrs?.fontSize ?? null,
          },
        };

      case "highlight":
        return {
          type: "highlight",
          attrs: {
            color: mark.attrs?.color ?? null,
            backgroundColor: mark.attrs?.backgroundColor ?? null,
          },
        };

      case "link":
        return {
          type: "link",
          attrs: {
            href: mark.attrs?.href ?? null,
            target: mark.attrs?.target ?? null,
            rel: mark.attrs?.rel ?? null,
          },
        };

      default:
        return { type: mark.type };
    }
  });
}

function segmentsToTiptap(
  segments?: ASTTextSegment[],
  fallbackText = "",
  fallbackMarks?: ASTMark[]
): JSONContent[] {
  if (segments?.length) {
    return segments.map((segment) => ({
      type: "text",
      text: segment.text,
      ...(segment.marks?.length
        ? { marks: astMarksToTiptap(segment.marks) }
        : {}),
    }));
  }

  return fallbackText
    ? [{
        type: "text",
        text: fallbackText,
        ...(fallbackMarks?.length
          ? { marks: astMarksToTiptap(fallbackMarks) }
          : {}),
      }]
    : [];
}

function getFormattingAttrs(node: ASTNode) {
  return {
    textAlign: node.alignment ?? null,
    indent: node.indent ?? 0,
    paragraphStyle: node.paragraphStyle ?? "normal",
    ...(node.lineHeight ? { lineHeight: node.lineHeight } : {}),
  };
}

function convertListItem(node: JSONContent): ASTNode {
  const paragraph = node.content?.find((item) => item.type === "paragraph");
  const data = paragraph
    ? getNodeTextData(paragraph)
    : { text: getText(node), segments: getSegments(node) };

  return {
    id: getNodeId(node),
    type: "listItem",
    ...data,
    children: (node.content ?? [])
      .filter((child) =>
        child.type === "bulletList" || child.type === "orderedList"
      )
      .map(convertNode)
      .filter((child): child is ASTNode => child !== null),
  };
}

function convertNode(node: JSONContent): ASTNode | null {
  const id = getNodeId(node);

  switch (node.type) {
    case "heading":
      return {
        id,
        type: "heading",
        ...getNodeTextData(node),
        level: Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1))) as
          1 | 2 | 3 | 4 | 5 | 6,
      };

    case "paragraph":
      return {
        id,
        type: "paragraph",
        ...getNodeTextData(node),
      };

    case "blockquote": {
      const paragraph = node.content?.find((item) => item.type === "paragraph");
      const data = paragraph
        ? getNodeTextData(paragraph)
        : getNodeTextData(node);

      return {
        id,
        type: "quote",
        ...data,
      };
    }

    case "codeBlock":
      return {
        id,
        type: "code",
        text: getText(node),
        language: String(node.attrs?.language ?? "plaintext"),
      };

    case "bulletList":
    case "orderedList":
      return {
        id,
        type: "list",
        ordered: node.type === "orderedList",
        children: (node.content ?? [])
          .filter((child) => child.type === "listItem")
          .map(convertListItem),
      };

    case "image":
      return {
        id,
        type: "image",
        src: String(node.attrs?.src ?? ""),
        ...(node.attrs?.alt ? { alt: String(node.attrs.alt) } : {}),
        ...(node.attrs?.title ? { title: String(node.attrs.title) } : {}),
        ...(node.attrs?.width ? { width: String(node.attrs.width) } : {}),
      };

    case "horizontalRule":
      return {
        id,
        type: "horizontalRule",
      };

    case "table":
      return {
        id,
        type: "table",
        children: (node.content ?? [])
          .map(convertNode)
          .filter((child): child is ASTNode => child !== null),
      };

    case "tableRow":
      return {
        id,
        type: "tableRow",
        children: (node.content ?? [])
          .map(convertNode)
          .filter((child): child is ASTNode => child !== null),
      };

    case "tableCell":
    case "tableHeader":
      return {
        id,
        type: "tableCell",
        header: node.type === "tableHeader",
        ...(Number(node.attrs?.colspan) > 1
          ? { colspan: Number(node.attrs?.colspan) }
          : {}),
        ...(Number(node.attrs?.rowspan) > 1
          ? { rowspan: Number(node.attrs?.rowspan) }
          : {}),
        children: (node.content ?? [])
          .map(convertNode)
          .filter((child): child is ASTNode => child !== null),
      };

    case "taskList":
      return {
        id,
        type: "taskList",
        children: (node.content ?? [])
          .filter((child) => child.type === "taskItem")
          .map((child): ASTNode => ({
            id: getNodeId(child),
            type: "taskItem",
            checked: Boolean(child.attrs?.checked),
            children: (child.content ?? [])
              .map(convertNode)
              .filter((item): item is ASTNode => item !== null),
          })),
      };

    default:
      return null;
  }
}

export function tiptapToAST(content: JSONContent): ASTNode[] {
  return (content.content ?? [])
    .map(convertNode)
    .filter((node): node is ASTNode => node !== null);
}

function astNodeToTiptap(node: ASTNode): JSONContent {
  switch (node.type) {
    case "heading":
      return {
        type: "heading",
        attrs: {
          id: node.id,
          level: node.level ?? 1,
          ...getFormattingAttrs(node),
        },
        content: segmentsToTiptap(node.segments, node.text, node.marks),
      };

    case "paragraph":
      return {
        type: "paragraph",
        attrs: { id: node.id, ...getFormattingAttrs(node) },
        content: segmentsToTiptap(node.segments, node.text, node.marks),
      };

    case "quote":
      return {
        type: "blockquote",
        attrs: { id: node.id },
        content: [{
          type: "paragraph",
          attrs: getFormattingAttrs(node),
          content: segmentsToTiptap(node.segments, node.text, node.marks),
        }],
      };

    case "code":
      return {
        type: "codeBlock",
        attrs: { id: node.id, language: node.language ?? "plaintext" },
        content: node.text ? [{ type: "text", text: node.text }] : [],
      };

    case "list":
      return {
        type: node.ordered ? "orderedList" : "bulletList",
        attrs: { id: node.id },
        content: (node.children ?? []).map((child) => ({
          type: "listItem",
          attrs: { id: child.id },
          content: [
            {
              type: "paragraph",
              attrs: getFormattingAttrs(child),
              content: segmentsToTiptap(child.segments, child.text, child.marks),
            },
            ...(child.children ?? []).map(astNodeToTiptap),
          ],
        })),
      };

    case "listItem":
      return {
        type: "paragraph",
        attrs: { id: node.id, ...getFormattingAttrs(node) },
        content: segmentsToTiptap(node.segments, node.text, node.marks),
      };

    case "image":
      return {
        type: "image",
        attrs: {
          id: node.id,
          src: node.src ?? "",
          alt: node.alt ?? null,
          title: node.title ?? null,
          ...(node.width ? { width: node.width } : {}),
        },
      };

    case "horizontalRule":
      return { type: "horizontalRule", attrs: { id: node.id } };

    case "table":
      return {
        type: "table",
        attrs: { id: node.id },
        content: (node.children ?? []).map(astNodeToTiptap),
      };

    case "tableRow":
      return {
        type: "tableRow",
        attrs: { id: node.id },
        content: (node.children ?? []).map(astNodeToTiptap),
      };

    case "tableCell":
      return {
        type: node.header ? "tableHeader" : "tableCell",
        attrs: {
          id: node.id,
          colspan: node.colspan ?? 1,
          rowspan: node.rowspan ?? 1,
        },
        content: (node.children ?? []).map(astNodeToTiptap),
      };

    case "taskList":
      return {
        type: "taskList",
        attrs: { id: node.id },
        content: (node.children ?? []).map(astNodeToTiptap),
      };

    case "taskItem":
      return {
        type: "taskItem",
        attrs: { id: node.id, checked: Boolean(node.checked) },
        content: (node.children ?? []).map(astNodeToTiptap),
      };
  }
}

export function astToTiptap(nodes: ASTNode[]): JSONContent {
  return {
    type: "doc",
    content: nodes.map(astNodeToTiptap),
  };
}
