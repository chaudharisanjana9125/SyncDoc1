export interface ASTMark {
  type:
    | "bold"
    | "italic"
    | "underline"
    | "strike"
    | "textStyle"
    | "highlight"
    | "link";
  attrs?: {
    color?: string;
    backgroundColor?: string;
    fontFamily?: string;
    fontSize?: string;
    lineHeight?: string;
    href?: string;
    target?: string;
    rel?: string;
  };
}

export interface ASTTextSegment {
  text: string;
  marks?: ASTMark[];
}

export interface ASTNode {
  id: string;
  type:
    | "heading"
    | "paragraph"
    | "code"
    | "list"
    | "listItem"
    | "quote"
    | "image"
    | "horizontalRule"
    | "table"
    | "tableRow"
    | "tableCell"
    | "taskList"
    | "taskItem";
  text?: string;
  level?: number;
  language?: string;
  ordered?: boolean;
  alignment?: "left" | "center" | "right" | "justify";
  paragraphStyle?: "normal" | "title" | "subtitle";
  indent?: number;
  lineHeight?: string;
  marks?: ASTMark[];
  segments?: ASTTextSegment[];
  src?: string;
  alt?: string;
  title?: string;
  width?: string;
  header?: boolean;
  colspan?: number;
  rowspan?: number;
  checked?: boolean;
  children?: ASTNode[];
}

export type DocumentAccessRole = "owner" | "editor" | "viewer";

export interface ASTDocument {
  accessRole?: DocumentAccessRole;
  _id?: string;
  documentId: string;
  title: string;
  nodes: ASTNode[];
  createdAt?: string;
  updatedAt?: string;
}

interface APIResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

const API_BASE_URL = "/api/documents";

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(sessionStorage.getItem("syncdoc_token")
        ? {
            Authorization: `Bearer ${sessionStorage.getItem("syncdoc_token")}`,
          }
        : {}),
      ...options.headers,
    },
  });

  const result = (await response.json()) as APIResponse<T>;

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Something went wrong");
  }

  return result.data;
}

export interface DocumentInvitation {
  documentId: string;
  title: string;
  token: string;
  role: "editor" | "viewer";
  expiresAt: string;
}
export const documentService = {
  getAll: () => request<ASTDocument[]>(""),

  getById: (documentId: string) =>
    request<ASTDocument>(`/${encodeURIComponent(documentId)}`),

  create: (document: ASTDocument) =>
    request<ASTDocument>("", {
      method: "POST",
      body: JSON.stringify(document),
    }),

  updateTitle: (documentId: string, title: string) =>
    request<ASTDocument>(`/${encodeURIComponent(documentId)}/title`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),

  update: (
    documentId: string,
    updates: Pick<ASTDocument, "title" | "nodes">
  ) =>
    request<ASTDocument>(`/${encodeURIComponent(documentId)}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
  getShared: () => request<ASTDocument[]>("/shared"),

  createInvitation: (documentId: string, role: "editor" | "viewer") =>
    request<DocumentInvitation>(`/${encodeURIComponent(documentId)}/invitations`, {
      method: "POST",
      body: JSON.stringify({ role }),
    }),

  acceptInvitation: (token: string) =>
    request<{ documentId: string; title: string; role: "editor" | "viewer" }>(
      "/invitations/accept",
      {
        method: "POST",
        body: JSON.stringify({ token }),
      }
    ),

  revokeInvitation: (documentId: string, token: string) =>
    request<{ success: boolean; message: string }>(
      `/${encodeURIComponent(documentId)}/invitations/${encodeURIComponent(token)}`,
      { method: "DELETE" }
    ),

  share: (
    documentId: string,
    email: string,
    role: "editor" | "viewer"
  ) =>
    request<ASTDocument>(`/${encodeURIComponent(documentId)}/share`, {
      method: "POST",
      body: JSON.stringify({ email, role }),
    }),

  removeCollaborator: (documentId: string, collaboratorUserId: string) =>
    request<ASTDocument>(
      `/${encodeURIComponent(documentId)}/share/${encodeURIComponent(collaboratorUserId)}`,
      { method: "DELETE" }
    ),

  delete: (documentId: string) =>
    request<{ success: boolean; message: string }>(
      `/${encodeURIComponent(documentId)}`,
      { method: "DELETE" }
    ),
};
