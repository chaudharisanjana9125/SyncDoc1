import type { JSONContent } from "@tiptap/core";
import type {
  ASTNode,
  ASTMark,
  ASTTextSegment,
} from "../services/document.service";

const createId = () => crypto.randomUUID();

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

export function tiptapToAST(content: JSONContent): ASTNode[] {
  const nodes: ASTNode[] = [];

  for (const node of content.content ?? []) {
    const id = createId();

    switch (node.type) {
      case "heading": {
        nodes.push({
          id,
          type: "heading",
          ...getNodeTextData(node),
          level: Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1))) as
            1 | 2 | 3 | 4 | 5 | 6,
        });
        break;
      }

      case "paragraph":
      case "blockquote": {
        nodes.push({
          id,
          type: node.type === "blockquote" ? "quote" : "paragraph",
          ...getNodeTextData(node),
        });
        break;
      }

      case "codeBlock":
        nodes.push({
          id,
          type: "code",
          text: getText(node),
          language: String(node.attrs?.language ?? "plaintext"),
        });
        break;

      case "bulletList":
      case "orderedList": {
        const children: ASTNode[] = (node.content ?? [])
          .filter((child) => child.type === "listItem")
          .map((child) => {
            const paragraph = child.content?.find(
              (item) => item.type === "paragraph"
            );
            const data = paragraph
              ? getNodeTextData(paragraph)
              : { text: getText(child), segments: getSegments(child) };

            return {
              id: createId(),
              type: "listItem" as const,
              ...data,
            };
          });

        nodes.push({
          id,
          type: "list",
          ordered: node.type === "orderedList",
          children: children as Extract<ASTNode, { type: "listItem" }>[],
        });
        break;
      }

      default:
        break;
    }
  }

  return nodes;
}

export function astToTiptap(nodes: ASTNode[]): JSONContent {
  return {
    type: "doc",
    content: nodes.map((node): JSONContent => {
      switch (node.type) {
        case "heading":
          return {
            type: "heading",
            attrs: {
              level: node.level,
              ...getFormattingAttrs(node),
            },
            content: segmentsToTiptap(node.segments, node.text, node.marks),
          };

        case "paragraph":
          return {
            type: "paragraph",
            attrs: getFormattingAttrs(node),
            content: segmentsToTiptap(node.segments, node.text, node.marks),
          };

        case "quote":
          return {
            type: "blockquote",
            content: [{
              type: "paragraph",
              attrs: getFormattingAttrs(node),
              content: segmentsToTiptap(node.segments, node.text, node.marks),
            }],
          };

        case "code":
          return {
            type: "codeBlock",
            attrs: { language: node.language },
            content: node.text ? [{ type: "text", text: node.text }] : [],
          };

        case "list":
          return {
            type: node.ordered ? "orderedList" : "bulletList",
            content: (node.children ?? []).map((child) => ({
              type: "listItem",
              content: [{
                type: "paragraph",
                attrs: getFormattingAttrs(child),
                content: segmentsToTiptap(child.segments, child.text, child.marks),
              }],
            })),
          };

        case "listItem":
          return {
            type: "paragraph",
            attrs: getFormattingAttrs(node),
            content: segmentsToTiptap(node.segments, node.text, node.marks),
          };
      }
    }),
  };
}
