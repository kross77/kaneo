import { contentToMarkdown } from "../content";
import { getReadablePage } from "../access";

async function exportPageMarkdown(pageId: string, userId: string) {
  const page = await getReadablePage(pageId, userId);
  const markdown = contentToMarkdown(page.content);
  const withTitle = page.title ? `# ${page.title}\n\n${markdown}` : markdown;
  return { markdown: withTitle.trim() };
}

export default exportPageMarkdown;
