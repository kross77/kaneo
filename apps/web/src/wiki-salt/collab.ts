import * as Y from "yjs";
import { Awareness } from "y-protocols/awareness";

/**
 * Local-only SaltProvider for Kaneo wiki.
 * Same public surface as Salt's realtime provider, without WebSockets —
 * BlockNote still gets a Y.Doc; Kaneo API persists materialized content.
 */
export class SaltProvider {
  doc: Y.Doc;
  awareness: Awareness;
  synced = false;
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
    queueMicrotask(() => {
      this.synced = true;
      this.isNew = this.doc.getXmlFragment("blocknote").length === 0;
      this.onSynced(this.isNew);
    });
  }

  replaced() {
    this.replacedDoc = true;
    this.gen = null;
  }

  destroy() {
    try {
      this.awareness.destroy();
    } catch {
      /* ignore */
    }
    this.doc.destroy();
  }

  reconnect() {
    this.onReset();
    this.synced = true;
    this.onSynced(this.isNew);
  }
}
