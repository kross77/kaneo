import type { WikiPage } from "@/types/wiki";
import WikiBlockNoteEditor from "./blocknote/wiki-blocknote-editor";

type WikiPageEditorProps = {
  workspaceId: string;
  page: WikiPage;
};

/** Wiki body editor — BlockNote (Salt-compatible), Kaneo API backend. */
export default function WikiPageEditor(props: WikiPageEditorProps) {
  return <WikiBlockNoteEditor key={props.page.id} {...props} />;
}
