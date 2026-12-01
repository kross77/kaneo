import createPage from "./create-page";
import updatePageContent from "./update-page-content";
import { markdownToDoc } from "../content";

async function importMarkdown(
  input: {
    workspaceId: string;
    projectId?: string;
    parentId?: string;
    title: string;
    markdown: string;
  },
  userId: string,
  authorName: string,
) {
  const page = await createPage(
    {
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      parentId: input.parentId,
      title: input.title,
      type: "doc",
    },
    userId,
  );

  const content = markdownToDoc(input.markdown);
  return updatePageContent(page.id, content, 0, userId, authorName);
}

export default importMarkdown;
