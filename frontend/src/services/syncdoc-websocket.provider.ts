import * as Y from "yjs";
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate } from "y-protocols/awareness";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import * as syncProtocol from "y-protocols/sync";

export type SyncConnectionStatus =
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

type StatusHandler = (
  status: SyncConnectionStatus,
  message?: string
) => void;

export interface BlockLock {
  blockId: string;
  userId: string;
  lockedAt: number;
}

type LocksChangeHandler = (locks: BlockLock[]) => void;
type LockRejectedHandler = (
  message: string,
  currentLock?: BlockLock
) => void;

function isBlockLock(value: unknown): value is BlockLock {
  if (!value || typeof value !== "object") return false;

  const lock = value as Record<string, unknown>;

  return (
    typeof lock.blockId === "string" &&
    lock.blockId.trim().length > 0 &&
    typeof lock.userId === "string" &&
    lock.userId.trim().length > 0 &&
    typeof lock.lockedAt === "number" &&
    Number.isFinite(lock.lockedAt) &&
    lock.lockedAt >= 0
  );
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;

  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(index, index + chunkSize)
    );
  }

  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

export class SyncDocWebSocketProvider {
  readonly awareness: Awareness;

  private socket: WebSocket | null = null;
  private initialized = false;
  private readOnly = false;
  private registered = false;
  private destroyed = false;
  private pendingMessages: ArrayBuffer[] = [];
  private seedState: Uint8Array | null = null;

  private readonly locks = new Map<string, BlockLock>();
  private readonly lockHandlers = new Set<LocksChangeHandler>();
  private readonly lockRejectedHandlers = new Set<LockRejectedHandler>();

  readonly documentId: string;
  readonly doc: Y.Doc;
  private readonly onStatus?: StatusHandler;

  constructor(
    documentId: string,
    doc: Y.Doc,
    onStatus?: StatusHandler
  ) {
    this.documentId = documentId;
    this.doc = doc;
    this.onStatus = onStatus;
    this.awareness = new Awareness(doc);

    this.doc.on("update", this.handleDocumentUpdate);
    this.awareness.on("update", this.handleAwarenessUpdate);
  }

  setReadOnly(readOnly: boolean): void {
    this.readOnly = readOnly;
  }

  getLocks(): BlockLock[] {
    return Array.from(this.locks.values());
  }

  getBlockLock(blockId: string): BlockLock | undefined {
    return this.locks.get(blockId);
  }

  onLocksChange(handler: LocksChangeHandler): () => void {
    this.lockHandlers.add(handler);
    handler(this.getLocks());

    return () => {
      this.lockHandlers.delete(handler);
    };
  }

  onLockRejected(handler: LockRejectedHandler): () => void {
    this.lockRejectedHandlers.add(handler);

    return () => {
      this.lockRejectedHandlers.delete(handler);
    };
  }

  lockBlock(blockId: string): boolean {
    return this.sendLockRequest("lock", blockId);
  }

  unlockBlock(blockId: string): boolean {
    return this.sendLockRequest("unlock", blockId);
  }

  private sendLockRequest(
    type: "lock" | "unlock",
    blockId: string
  ): boolean {
    const socket = this.socket;

    if (
      !blockId.trim() ||
      this.readOnly ||
      !this.registered ||
      !socket ||
      socket.readyState !== WebSocket.OPEN
    ) {
      return false;
    }

    socket.send(JSON.stringify({ type, blockId }));
    return true;
  }

  private notifyLocksChange(): void {
    const locks = this.getLocks();

    for (const handler of this.lockHandlers) {
      handler(locks);
    }
  }

  private notifyLockRejected(
    message: string,
    currentLock?: BlockLock
  ): void {
    for (const handler of this.lockRejectedHandlers) {
      handler(message, currentLock);
    }
  }

  connect(seedState: Uint8Array): void {
    if (this.destroyed || this.socket) return;

    const token = sessionStorage.getItem("syncdoc_token");

    if (!token) {
      this.onStatus?.("error", "Your login session is missing. Please sign in again.");
      return;
    }

    this.seedState = seedState;
    this.initialized = false;
    this.registered = false;
    this.pendingMessages = [];

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const url =
      `${protocol}//${window.location.host}/sync/` +
      `${encodeURIComponent(this.documentId)}?token=${encodeURIComponent(token)}`;

    this.onStatus?.("connecting");

    const socket = new WebSocket(url);
    socket.binaryType = "arraybuffer";
    this.socket = socket;

    socket.onopen = () => {
      if (this.destroyed || this.socket !== socket) return;

      socket.send(JSON.stringify({
        type: "initialize",
        state: toBase64(this.seedState ?? new Uint8Array()),
      }));
    };

    socket.onmessage = (event: MessageEvent) => {
      if (this.destroyed || this.socket !== socket) return;

      if (typeof event.data === "string") {
        this.handleJsonMessage(event.data);
        return;
      }

      if (event.data instanceof ArrayBuffer) {
        if (!this.initialized) {
          this.pendingMessages.push(event.data);
        } else {
          this.handleBinaryMessage(event.data);
        }
      }
    };

    socket.onerror = () => {
      this.onStatus?.("error", "Unable to connect to document synchronization.");
    };

    socket.onclose = () => {
      if (this.socket === socket) {
        this.socket = null;
      }

      this.initialized = false;
      this.registered = false;

      if (!this.destroyed) {
        this.onStatus?.("disconnected");
      }
    };
  }

  private handleJsonMessage(rawMessage: string): void {
    let message: Record<string, unknown>;

    try {
      message = JSON.parse(rawMessage) as Record<string, unknown>;
    } catch {
      this.onStatus?.("error", "The synchronization server sent an invalid message.");
      return;
    }

    if (message.type === "registered") {
      this.registered = true;
      this.sendLocalAwareness();
      return;
    }

    if (message.type === "lock-state") {
      if (!Array.isArray(message.locks)) return;

      this.locks.clear();

      for (const value of message.locks) {
        if (isBlockLock(value)) {
          this.locks.set(value.blockId, value);
        }
      }

      this.notifyLocksChange();
      return;
    }

    if (message.type === "block-locked") {
      if (!isBlockLock(message.lock)) return;

      this.locks.set(message.lock.blockId, message.lock);
      this.notifyLocksChange();
      return;
    }

    if (message.type === "block-unlocked") {
      if (typeof message.blockId !== "string") return;

      this.locks.delete(message.blockId);
      this.notifyLocksChange();
      return;
    }

    if (
      message.type === "lock-rejected" ||
      message.type === "unlock-rejected"
    ) {
      const currentLock = isBlockLock(message.currentLock)
        ? message.currentLock
        : undefined;

      if (currentLock) {
        this.locks.set(currentLock.blockId, currentLock);
        this.notifyLocksChange();
      }

      this.notifyLockRejected(
        typeof message.message === "string"
          ? message.message
          : "The block lock request was rejected.",
        currentLock
      );
      return;
    }

    if (message.type === "awareness" && typeof message.update === "string") {
      try {
        applyAwarenessUpdate(
          this.awareness,
          fromBase64(message.update),
          this.socket
        );
      } catch {
        this.onStatus?.("error", "Unable to process collaborator presence.");
      }

      return;
    }

    if (message.type === "initialize-result") {
      if (typeof message.state !== "string") {
        this.onStatus?.(
          "error",
          typeof message.message === "string"
            ? message.message
            : "The server did not return the document state."
        );
        return;
      }

      try {
        // The server's state is authoritative, whether it accepted our seed
        // or returned an already-persisted collaborative document.
        Y.applyUpdate(this.doc, fromBase64(message.state), this);

        this.initialized = true;
        this.onStatus?.("connected");

        const queuedMessages = this.pendingMessages;
        this.pendingMessages = [];

        for (const binaryMessage of queuedMessages) {
          this.handleBinaryMessage(binaryMessage);
        }

        this.sendLocalAwareness();
      } catch {
        this.onStatus?.("error", "Unable to initialize the collaborative document.");
      }

      return;
    }

    if (message.type === "error") {
      this.onStatus?.(
        "error",
        typeof message.message === "string"
          ? message.message
          : "The synchronization server reported an error."
      );
    }
  }

  private handleBinaryMessage(data: ArrayBuffer): void {
    if (!this.socket || !this.initialized) return;

    try {
      const decoder = decoding.createDecoder(new Uint8Array(data));
      const messageType = decoding.readVarUint(decoder);

      // The current backend supports the Yjs sync protocol.
      if (messageType !== 0) return;

      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, 0);

      syncProtocol.readSyncMessage(
        decoder,
        encoder,
        this.doc,
        this.socket
      );

      if (encoding.length(encoder) > 1 && this.socket.readyState === WebSocket.OPEN) {
        this.socket.send(encoding.toUint8Array(encoder));
      }
    } catch {
      this.onStatus?.("error", "Unable to process a document synchronization update.");
    }
  }

  private readonly handleDocumentUpdate = (
    update: Uint8Array,
    origin: unknown
  ): void => {
    if (
      origin === this ||
      origin === this.socket ||
      this.readOnly ||
      !this.initialized ||
      !this.socket ||
      this.socket.readyState !== WebSocket.OPEN
    ) {
      return;
    }

    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, 0);
    syncProtocol.writeUpdate(encoder, update);

    this.socket.send(encoding.toUint8Array(encoder));
  };

  private readonly handleAwarenessUpdate = (
    changes: {
      added: number[];
      updated: number[];
      removed: number[];
    },
    origin: unknown
  ): void => {
    if (origin === this.socket || origin === this) return;

    const changedClients = [
      ...changes.added,
      ...changes.updated,
      ...changes.removed,
    ];

    if (changedClients.length === 0) return;

    const socket = this.socket;

    if (
      !this.initialized ||
      !this.registered ||
      !socket ||
      socket.readyState !== WebSocket.OPEN
    ) {
      return;
    }

    const update = encodeAwarenessUpdate(this.awareness, changedClients);

    socket.send(JSON.stringify({
      type: "awareness",
      update: toBase64(update),
    }));
  };

  private sendLocalAwareness(): void {
    const socket = this.socket;

    if (
      !this.initialized ||
      !this.registered ||
      !socket ||
      socket.readyState !== WebSocket.OPEN
    ) {
      return;
    }

    const clientId = this.doc.clientID;
    const update = encodeAwarenessUpdate(this.awareness, [clientId]);

    socket.send(JSON.stringify({
      type: "awareness",
      update: toBase64(update),
    }));
  }

  destroy(): void {
    if (this.destroyed) return;

    this.destroyed = true;
    this.doc.off("update", this.handleDocumentUpdate);
    this.awareness.off("update", this.handleAwarenessUpdate);

    if (this.socket) {
      this.socket.onclose = null;
      this.socket.close();
      this.socket = null;
    }

    this.pendingMessages = [];
    this.locks.clear();
    this.lockHandlers.clear();
    this.lockRejectedHandlers.clear();
    this.awareness.destroy();
    this.doc.destroy();
  }
}
