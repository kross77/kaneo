import * as Y from "yjs";
import { Awareness } from "y-protocols/awareness";

/**
 * In-memory SaltProvider stand-in for Kaneo: no WebSocket relay.
 * Marks itself synced immediately so BlockNote collaboration still works
 * while autosave materializes to the Kaneo wiki API.
 */
export class SaltProvider {
  doc: Y.Doc;
  awareness: Awareness;
  synced = true;
  isNew = false;
  gen: number | null;
  replacedDoc = false;
  readonly pageId: string;

  private onSynced: (isNew: boolean) => void;
  private onReset: () => void;

  constructor(
    pageId: string,
    gen: number | null,
    onSynced: (isNew: boolean) => void,
    onReset: () => void,
  ) {
    this.pageId = pageId;
    this.gen = gen;
    this.onSynced = onSynced;
    this.onReset = onReset;
    this.doc = new Y.Doc();
    this.awareness = new Awareness(this.doc);
    // BlockNote waits for synced before editing — fire next tick.
    queueMicrotask(() => {
      this.synced = true;
      this.onSynced(this.isNew);
    });
  }

  replaced() {
    this.replacedDoc = true;
    this.gen = null;
  }

  destroy() {
    this.awareness.destroy();
    this.doc.destroy();
  }

  /** No-op reconnect for local provider. */
  reconnect() {
    this.onReset();
    this.onSynced(this.isNew);
  }
}
