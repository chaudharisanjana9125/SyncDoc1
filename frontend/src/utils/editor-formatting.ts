import { Extension } from "@tiptap/core";

const EditorFormatting = Extension.create({
  name: "editorFormatting",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element) =>
              Number(element.getAttribute("data-indent") ?? 0),
            renderHTML: (attributes) => {
              const indent = Number(attributes.indent ?? 0);

              return indent > 0
                ? {
                    "data-indent": String(indent),
                    style: `margin-left: ${indent * 24}px`,
                  }
                : {};
            },
          },
          paragraphStyle: {
            default: "normal",
            parseHTML: (element) =>
              element.getAttribute("data-paragraph-style") ?? "normal",
            renderHTML: (attributes) =>
              attributes.paragraphStyle &&
              attributes.paragraphStyle !== "normal"
                ? {
                    "data-paragraph-style": attributes.paragraphStyle,
                    class: `paragraph-style-${attributes.paragraphStyle}`,
                  }
                : {},
          },
        },
      },
      {
        types: [
          "paragraph",
          "heading",
          "codeBlock",
          "blockquote",
          "bulletList",
          "orderedList",
          "listItem",
          "image",
          "horizontalRule",
          "table",
          "tableRow",
          "tableCell",
          "tableHeader",
          "taskList",
          "taskItem",
        ],
        attributes: {
          id: {
            default: null,
            parseHTML: (element) =>
              element.getAttribute("data-block-id"),
            renderHTML: (attributes) =>
              attributes.id
                ? { "data-block-id": String(attributes.id) }
                : {},
          },
        },
      },
    ];
  },
});

export default EditorFormatting;
