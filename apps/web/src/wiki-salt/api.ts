import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type {
  WikiComment,
  WikiNote,
  WikiPage,
  WikiPageMeta,
  WikiRevision,
} from "@/types/wiki";
import listPagesFetcher from "@/fetchers/wiki/list-pages";
import listTrashFetcher from "@/fetchers/wiki/list-trash";
import getPageFetcher from "@/fetchers/wiki/get-page";
import createPageFetcher, {
  type CreatePageInput,
} from "@/fetchers/wiki/create-page";
import updatePageMetaFetcher, {
  type UpdatePageMetaInput,
} from "@/fetchers/wiki/update-page-meta";
import updatePageContentFetcher from "@/fetchers/wiki/update-page-content";
import movePageFetcher from "@/fetchers/wiki/move-page";
import trashPageFetcher from "@/fetchers/wiki/trash-page";
import restorePageFetcher from "@/fetchers/wiki/restore-page";
import deletePageFetcher from "@/fetchers/wiki/delete-page";
import searchPagesFetcher from "@/fetchers/wiki/search-pages";
import listBacklinksFetcher from "@/fetchers/wiki/list-backlinks";
import getGraphFetcher from "@/fetchers/wiki/get-graph";
import listRevisionsFetcher from "@/fetchers/wiki/list-revisions";
import restoreRevisionFetcher from "@/fetchers/wiki/restore-revision";
import listCommentsFetcher from "@/fetchers/wiki/list-comments";
import createCommentFetcher from "@/fetchers/wiki/create-comment";
import listNotesFetcher from "@/fetchers/wiki/list-notes";
import createNoteFetcher from "@/fetchers/wiki/create-note";
import listFavoritesFetcher from "@/fetchers/wiki/list-favorites";
import toggleFavoriteFetcher from "@/fetchers/wiki/toggle-favorite";
import createShareFetcher from "@/fetchers/wiki/create-share";
import revokeShareFetcher from "@/fetchers/wiki/revoke-share";
import exportPageFetcher from "@/fetchers/wiki/export-page";
import importMarkdownFetcher from "@/fetchers/wiki/import-markdown";
import updateCollectionFetcher from "@/fetchers/wiki/update-collection";
import type { AgentWork } from "./agentPresence";
import type {
  Backlink,
  CollectionConfig,
  Comment,
  CommentAnchor,
  Me,
  Page,
  PageMeta,
  PropDef,
  Revision,
  SearchResult,
  UpdateInfo,
  User,
  ViewDef,
  Workspace,
} from "./types";
import { normalizeCollectionConfig } from "./types";
import { t } from "./i18n";
import type { Prefs } from "./i18n";
import { formatBytes } from "./format";
import { serverMessage } from "./serverErrors";

/** An error carrying an HTTP status and a machine-readable reason, so callers
 *  can branch on those rather than on the message text — the text changes with
 *  every rewording, and a branch on it breaks silently. */
export class ApiError extends Error {
  status: number;
  /** Reason from the response's `code` field, e.g. `2fa_required`. Empty when
   *  the endpoint sends none. */
  code: string;
  constructor(message: string, status: number, code = "") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Module-level context. Kaneo is multi-workspace and auth lives outside Salt,
// so the host (wiki-salt-host.tsx) injects both before the Salt App renders.
// ---------------------------------------------------------------------------

let workspaceId = "";
let projectId: string | null = null;

export function setWikiSaltWorkspace(id: string) {
  workspaceId = id;
}

export function getWikiSaltWorkspace() {
  return workspaceId;
}

/** Null is the shared workspace wiki. A project id scopes the tree to that project. */
export function setWikiSaltProject(id: string | null) {
  projectId = id;
}

export function getWikiSaltProject() {
  return projectId;
}

let currentUser: User | null = null;

export function setWikiSaltUser(user: User | null) {
  currentUser = user;
}

// ---------------------------------------------------------------------------
// Error plumbing (shared by the Kaneo-backed calls and the legacy /api ones).
// ---------------------------------------------------------------------------

/** Turn an error response into an ApiError — the same handling for JSON calls
 *  as for file uploads, which cannot send JSON. */
async function toApiError(res: Response, fallback: string): Promise<ApiError> {
  let msg = fallback || res.statusText;
  let code = "";
  let data: Record<string, unknown> | undefined;
  try {
    const body = (await res.json()) as Record<string, unknown>;
    msg = (body.error as string) ?? (body.message as string) ?? msg;
    code = (body.code as string) ?? "";
    data = body;
  } catch {
    if (res.status === 413) msg = t("The file is too large for this instance.");
  }
  return new ApiError(serverMessage(code, msg, data), res.status, code);
}

/** An expired session sends the user back to the sign-in screen. */
function throwApiError(url: string, err: ApiError): never {
  if (err.status === 401 && !/^\/api\/(login|signup|setup)\b/.test(url)) {
    window.dispatchEvent(new Event("salt:unauthorized"));
    throw new ApiError("unauthorized", 401, "session_expired");
  }
  throw err;
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...((init?.headers as Record<string, string> | undefined) ?? {}),
    },
  });
  if (!res.ok) throwApiError(url, await toApiError(res, ""));
  return res.json() as Promise<T>;
}

/** Normalise a Kaneo fetcher rejection (an `HttpError`) into Salt's `ApiError`,
 *  and bounce an expired session to the sign-in screen the way Salt expects. */
function toSaltError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  const he = e as { status?: number; message?: string; code?: string } | null;
  if (he && typeof he.status === "number") {
    return new ApiError(
      he.message ?? "Request failed",
      he.status,
      he.code ?? "",
    );
  }
  return new ApiError((e as Error)?.message ?? "Request failed", 0);
}

/** Run a Kaneo fetcher, converting errors to Salt `ApiError`s. */
async function run<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    const err = toSaltError(e);
    if (err.status === 401) {
      window.dispatchEvent(new Event("salt:unauthorized"));
      throw new ApiError("unauthorized", 401, "session_expired");
    }
    throw err;
  }
}

/** Raw Hono-client call for the few wiki routes without a dedicated fetcher. */
async function callJson<T>(p: Promise<Response>): Promise<T> {
  const res = await p;
  if (!res.ok) throw await HttpError.fromResponse(res);
  return res.json() as Promise<T>;
}

/** The query an editor's autosave carries. Kept for Editor.tsx's keepalive
 *  path, which still speaks the Salt URL shape. */
export function materializeQuery(opts?: {
  materialize?: boolean;
  gen?: number | null;
  replaced?: boolean;
}): string {
  if (!opts?.materialize) return "";
  if (opts.gen == null) return "?materialize=1";
  return `?materialize=1&gen=${opts.gen}${opts.replaced ? "&replaced=1" : ""}`;
}

// ---------------------------------------------------------------------------
// Kaneo <-> Salt shape conversion.
// ---------------------------------------------------------------------------

/** Salt stores a page body as a BlockNote block array. Kaneo stores a JSON
 *  document `{ format: 'blocknote', blocks: [...] }` (or a legacy TipTap doc).
 *  Hand Salt the blocks when they exist, and an empty array otherwise. */
function blocksFromContent(
  content: Record<string, unknown> | null | undefined,
): unknown[] {
  if (
    content &&
    (content as { format?: unknown }).format === "blocknote" &&
    Array.isArray((content as { blocks?: unknown }).blocks)
  ) {
    return (content as { blocks: unknown[] }).blocks;
  }
  return [];
}

/** Wrap a Salt block array back into Kaneo's stored document shape. */
function wrapBlocks(blocks: unknown): Record<string, unknown> {
  return { format: "blocknote", blocks: Array.isArray(blocks) ? blocks : [] };
}

function toSaltMeta(p: WikiPageMeta): PageMeta {
  return {
    id: p.id,
    parentId: p.parentId ?? null,
    title: p.title,
    icon: p.icon ?? "",
    cover: p.cover ?? "",
    position: p.position,
    updatedAt: p.updatedAt,
    trashed: !!p.trashedAt,
    type: p.type,
    props: p.props ?? {},
    workspaceId: p.workspaceId,
    ownerId: p.ownerId,
    visibility: p.visibility,
    isTemplate: p.isTemplate,
    tags: p.tags ?? [],
    description: p.description ?? "",
    snippet: p.snippet ?? "",
    thumb: "",
    trashedAt: p.trashedAt ?? undefined,
    trashedBy: p.trashedBy ?? undefined,
  };
}

function toSaltPage(p: WikiPage | WikiPageMeta): Page {
  const meta = toSaltMeta(p as WikiPageMeta);
  const full = p as WikiPage;
  return {
    ...meta,
    content: blocksFromContent(full.content),
    createdAt: p.createdAt,
    docGen: p.docGen,
  };
}

function toSaltComment(c: WikiComment): Comment {
  return {
    id: c.id,
    blockId: c.blockId,
    authorId: c.authorId ?? "",
    authorName: c.authorName,
    body: c.body,
    createdAt: c.createdAt,
    resolvedAt: c.resolvedAt,
    anchor: (c.anchor ?? undefined) as CommentAnchor | undefined,
  };
}

function collectionConfigFrom(page: WikiPage): CollectionConfig {
  const col = page.collection;
  return normalizeCollectionConfig({
    schema: (col?.schema ?? []) as PropDef[],
    views: (col?.views ?? []) as ViewDef[],
  });
}

// ---------------------------------------------------------------------------

export const api = {
  // ---- Session / account (stubbed: auth is owned by Kaneo) ----------------
  me: (): Promise<Me> =>
    Promise.resolve({
      setupRequired: false,
      authenticated: !!currentUser,
      user: currentUser,
      version: "",
    }),

  // Webhooks: admin-only instance config — not exposed through the wiki embed.
  webhooks: () => req<import("./types").Webhook[]>("/api/webhooks"),
  createWebhook: (url: string, events: string[]) =>
    req<import("./types").Webhook>("/api/webhooks", {
      method: "POST",
      body: JSON.stringify({ url, events }),
    }),
  deleteWebhook: (id: string) =>
    req<{ ok: boolean }>(`/api/webhooks/${id}`, { method: "DELETE" }),

  putPrefs: (p: Prefs) =>
    req<Prefs>("/api/me/prefs", { method: "PUT", body: JSON.stringify(p) }),
  setup: (name: string, email: string, password: string) =>
    req<User>("/api/setup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),
  login: (email: string, password: string, code?: string) =>
    req<User>("/api/login", {
      method: "POST",
      body: JSON.stringify({ email, password, code }),
    }),
  logout: () => req<{ ok: boolean }>("/api/logout", { method: "POST" }),
  signup: (name: string, email: string, password: string) =>
    req<User>("/api/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),
  signupPolicy: () =>
    req<{
      mode: string;
      instanceName: string;
      oauthGoogle: boolean;
      oauthMicrosoft: boolean;
    }>("/api/signup-policy"),

  getSettings: () =>
    req<{
      instanceName: string;
      signupMode: string;
      allowedDomains: string;
      smtpHost: string;
      smtpPort: string;
      smtpUser: string;
      smtpFrom: string;
      smtpPassSet: boolean;
      publicBaseUrl: string;
      trustProxy: boolean;
      allowUserWorkspaces: boolean;
      createPersonalWorkspaces: boolean;
      agentAddressesOn: boolean;
      agentAddresses: string;
      anthropicAddresses: string;
      maxUploadMb: number;
      trashDays: number;
      auditDays: number;
      pdfCover: boolean;
      pdfIcon: boolean;
      pdfFooter: boolean;
      pdfWorkspace: boolean;
      pdfPageNums: boolean;
      pdfComments: boolean;
      pdfLinks: boolean;
      pdfLandscape: boolean;
      sessionDays: number;
      httpsDomain: string;
      httpsEnabled: boolean;
      googleClientId: string;
      googleSecretSet: boolean;
      msClientId: string;
      msSecretSet: boolean;
      msTenant: string;
      mailProvider: string;
      mailAddress: string;
      mailFrom: string;
    }>("/api/settings"),
  mailTest: () =>
    req<{ ok: boolean; to: string }>("/api/admin/mail-test", {
      method: "POST",
      body: "{}",
    }),
  mailDisconnect: () =>
    req<{ ok: boolean }>("/api/admin/mail-oauth/disconnect", {
      method: "POST",
      body: "{}",
    }),
  revertChange: (id: number) =>
    req<{ reverted: string[]; skipped: string[] }>(`/api/audit/${id}/revert`, {
      method: "POST",
    }),
  // No templates endpoint in Kaneo wiki yet.
  templates: (): Promise<PageMeta[]> => Promise.resolve([]),
  update: (): Promise<UpdateInfo> =>
    Promise.resolve({ available: false, current: "", enabled: false }),
  adminInfo: () =>
    req<{
      version: string;
      goVersion: string;
      os: string;
      uptimeSec: number;
      users: number;
      workspaces: number;
      pages: number;
      trashed: number;
      dbSize: number;
      uploadsSize: number;
      dataDir: string;
      yourIp: string;
      trustProxy: boolean;
    }>("/api/admin/info"),
  publicAccess: () =>
    req<{
      status: string;
      mode: string;
      url: string;
      lastError: string;
      tokenSet: boolean;
      autostart: boolean;
      cloudflaredHere: boolean;
      httpsDomain: string;
      httpsEnabled: boolean;
      localUrl: string;
      cloudflaredVersion: string;
      cloudflaredLatest: string;
      cloudflaredBehind: boolean;
      cloudflaredManaged: boolean;
      cloudflaredCheckedAt: string;
      cloudflaredCheckError: string;
      cloudflaredUpdating: boolean;
      cloudflaredAutoUpdate: boolean;
    }>("/api/admin/public-access"),
  tunnelAction: (action: string, token?: string, on?: boolean) =>
    req<unknown>("/api/admin/tunnel", {
      method: "POST",
      body: JSON.stringify({ action, token, on }),
    }),
  auditPrune: () =>
    req<{ removed: number; days: number }>("/api/admin/audit-prune", {
      method: "POST",
    }),
  putSettings: (patch: Record<string, unknown>) =>
    req<unknown>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  createInvite: (email: string, role: string, workspaceId: string) =>
    req<{ link: string; emailed: boolean }>("/api/invites", {
      method: "POST",
      body: JSON.stringify({ email, role, workspaceId }),
    }),
  inviteInfo: (token: string) =>
    req<{ email: string; workspace: string }>(`/api/invites/${token}`),
  acceptInvite: (
    token: string,
    name: string,
    email: string,
    password: string,
    code = "",
  ) =>
    req<User>(`/api/invites/${token}/accept`, {
      method: "POST",
      body: JSON.stringify({ name, email, password, code }),
    }),
  icsInfo: (rotate = false) =>
    req<{
      url: string;
      webcal: string;
      scopes: {
        id: string;
        kind: "all" | "workspace" | "collection";
        name: string;
        links: { url: string; webcal: string };
      }[];
    }>(`/api/ics${rotate ? "?rotate=1" : ""}`),
  twoFAStatus: () => req<{ enabled: boolean }>("/api/2fa"),
  twoFASetup: () =>
    req<{ secret: string; otpauthUrl: string; qr: string }>("/api/2fa/setup", {
      method: "POST",
    }),
  twoFAEnable: (code: string) =>
    req<{ enabled: boolean }>("/api/2fa/enable", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  twoFADisable: (code: string) =>
    req<{ enabled: boolean }>("/api/2fa/disable", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  listUsers: () => req<User[]>("/api/users"),
  accessOverview: () =>
    req<{
      workspaces: { id: string; name: string }[];
      memberships: { userId: string; workspaceId: string; role: string }[];
    }>("/api/admin/access"),
  setMembership: (userId: string, workspaceId: string, role: string) =>
    req<{ ok: boolean }>("/api/admin/membership", {
      method: "PUT",
      body: JSON.stringify({ userId, workspaceId, role }),
    }),
  breakGlass: (workspaceId: string, reason: string) =>
    req<{ ok: boolean; expiresAt: string; workspace: string }>(
      `/api/workspaces/${workspaceId}/break-glass`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      },
    ),
  listBreakGlass: (workspaceId: string) =>
    req<
      {
        id: string;
        user: string;
        reason: string;
        createdAt: string;
        expiresAt: string;
        revokedAt: string | null;
        active: boolean;
      }[]
    >(`/api/workspaces/${workspaceId}/break-glass`),
  revokeBreakGlass: (workspaceId: string, grantId: string) =>
    req<{ ok: boolean }>(
      `/api/workspaces/${workspaceId}/break-glass/${grantId}`,
      { method: "DELETE" },
    ),
  createUser: (u: {
    name: string;
    email: string;
    password: string;
    isAdmin: boolean;
    workspaces?: { id: string; role: string }[];
  }) => req<User>("/api/users", { method: "POST", body: JSON.stringify(u) }),
  updateUser: (
    id: string,
    patch: Partial<{
      name: string;
      email: string;
      color: string;
      avatar: string;
      password: string;
      currentPassword: string;
      isAdmin: boolean;
    }>,
  ) =>
    req<User>(`/api/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteUser: (id: string) =>
    req<{ ok: boolean }>(`/api/users/${id}`, { method: "DELETE" }),
  deletionImpact: (id: string) =>
    req<{
      userName: string;
      personal: { id: string; name: string; pages: number; members: number }[];
      orphaned: {
        id: string;
        name: string;
        pages: number;
        members: number;
        heir?: string;
      }[];
      shared: {
        id: string;
        name: string;
        pages: number;
        members: number;
        heir?: string;
      }[];
      pages: number;
    }>(`/api/users/${id}/deletion-impact`),
  transferOwner: (userId: string) =>
    req<{ ok: boolean; owner: string }>("/api/admin/transfer-owner", {
      method: "POST",
      body: JSON.stringify({ userId }),
    }),
  setUserDisabled: (id: string, disabled: boolean) =>
    req<User>(`/api/users/${id}/disabled`, {
      method: "PUT",
      body: JSON.stringify({ disabled }),
    }),
  strandedWorkspaces: () =>
    req<
      {
        id: string;
        name: string;
        owner: string;
        members: number;
        admins: number;
        pages: number;
        adoptable: boolean;
        deletable: boolean;
        personal: boolean;
      }[]
    >("/api/admin/stranded-workspaces"),
  adoptWorkspace: (id: string) =>
    req<{ ok: boolean; name: string }>(
      `/api/admin/stranded-workspaces/${id}/adopt`,
      { method: "POST" },
    ),
  deleteStrandedWorkspace: (id: string, confirm: string) =>
    req<{ ok: boolean }>(`/api/admin/stranded-workspaces/${id}`, {
      method: "DELETE",
      body: JSON.stringify({ confirm }),
    }),

  listTokens: () => req<import("./types").ApiToken[]>("/api/tokens"),
  createToken: (
    name: string,
    scope: "read" | "write" = "write",
    workspaces: string[] = [],
  ) =>
    req<{ id: string; token: string; scope: string; workspaces: string[] }>(
      "/api/tokens",
      {
        method: "POST",
        body: JSON.stringify({ name, scope, workspaces }),
      },
    ),
  deleteToken: (id: string) =>
    req<{ ok: boolean }>(`/api/tokens/${id}`, { method: "DELETE" }),

  // ---- Pages (Kaneo-backed) ----------------------------------------------
  listPages: async (): Promise<PageMeta[]> => {
    if (!workspaceId) return [];
    const [live, trash] = await Promise.all([
      run(listPagesFetcher(workspaceId, projectId)),
      run(listTrashFetcher(workspaceId, projectId)).catch(
        () => [] as WikiPageMeta[],
      ),
    ]);
    return [...live.map(toSaltMeta), ...trash.map(toSaltMeta)];
  },
  createPage: async (
    parentId: string | null,
    title = "",
    type: "doc" | "collection" = "doc",
    props?: Record<string, unknown>,
    wsArg?: string,
  ): Promise<Page> => {
    const ws = wsArg || workspaceId;
    const input: CreatePageInput = {
      workspaceId: ws,
      parentId: parentId ?? undefined,
      title,
      type,
      ...(projectId && ws === workspaceId ? { projectId } : {}),
    };
    const created = await run(createPageFetcher(input));
    if (props && Object.keys(props).length > 0) {
      return toSaltPage(
        await run(updatePageMetaFetcher(created.id, { props })),
      );
    }
    return toSaltPage(created);
  },
  getPage: async (id: string): Promise<Page> =>
    toSaltPage(await run(getPageFetcher(id))),
  updatePage: async (
    id: string,
    patch: Partial<{
      title: string;
      icon: string;
      cover: string;
      content: unknown;
      props: Record<string, unknown>;
      propsPatch: Record<string, unknown>;
      parentId: string | null;
      position: number;
      visibility: "workspace" | "private";
      isTemplate: boolean;
      tags: string[];
      description: string;
      workspaceId: string;
    }>,
    opts?: { materialize?: boolean; gen?: number | null; replaced?: boolean },
  ): Promise<Page> => {
    let last: WikiPage | null = null;

    // Content body -> Kaneo's optimistic-concurrency content endpoint.
    if (patch.content !== undefined) {
      let gen = opts?.gen;
      if (gen == null) gen = (await run(getPageFetcher(id))).docGen;
      try {
        last = await run(
          updatePageContentFetcher(id, wrapBlocks(patch.content), gen),
        );
      } catch (e) {
        const err = toSaltError(e);
        // Salt branches on `doc_replaced` to reload onto the fresh document.
        if (err.status === 409) {
          throw new ApiError(
            err.message || "Document replaced",
            409,
            "doc_replaced",
          );
        }
        throw err;
      }
    }

    // Reparent / reorder -> Kaneo's move endpoint.
    if (patch.parentId !== undefined || patch.position !== undefined) {
      const meta = await run(
        movePageFetcher(id, {
          parentId: patch.parentId ?? null,
          position: patch.position ?? 0,
        }),
      );
      last = { ...last, ...(meta as WikiPageMeta) } as WikiPage;
    }

    // Metadata (title/icon/cover/visibility/tags/description/props).
    const metaPatch: UpdatePageMetaInput = {};
    if (patch.title !== undefined) metaPatch.title = patch.title;
    if (patch.icon !== undefined) metaPatch.icon = patch.icon;
    if (patch.cover !== undefined) metaPatch.cover = patch.cover;
    if (patch.visibility !== undefined) metaPatch.visibility = patch.visibility;
    if (patch.tags !== undefined) metaPatch.tags = patch.tags;
    if (patch.description !== undefined)
      metaPatch.description = patch.description;
    if (patch.props !== undefined) metaPatch.props = patch.props;
    if (patch.propsPatch !== undefined) {
      const cur = last ?? (await run(getPageFetcher(id)));
      metaPatch.props = { ...cur.props, ...patch.propsPatch };
    }
    // Note: `isTemplate` and cross-workspace `workspaceId` moves have no Kaneo
    // equivalent yet — they are ignored rather than failing the whole call.
    if (Object.keys(metaPatch).length > 0) {
      last = await run(updatePageMetaFetcher(id, metaPatch));
    }

    if (!last) last = await run(getPageFetcher(id));
    return toSaltPage(last);
  },
  trashPage: async (id: string) => {
    await run(trashPageFetcher(id));
    return { ok: true };
  },
  duplicatePage: async (
    id: string,
    _fromTemplate = false,
    _asTemplate = false,
    title = "",
  ) => {
    const src = await run(getPageFetcher(id));
    const copy = await run(
      createPageFetcher({
        workspaceId: src.workspaceId,
        projectId: src.projectId ?? undefined,
        parentId: src.parentId ?? undefined,
        title: title || src.title,
        type: src.type,
      }),
    );
    if (
      src.content &&
      (src.content as { format?: unknown }).format === "blocknote"
    ) {
      await run(
        updatePageContentFetcher(copy.id, src.content, copy.docGen),
      ).catch(() => {});
    }
    return { id: copy.id };
  },
  importMarkdown: async (
    parentId: string | null,
    title: string,
    markdown: string,
  ) => {
    const page = await run(
      importMarkdownFetcher(workspaceId, {
        parentId: parentId ?? undefined,
        title,
        markdown,
        ...(projectId ? { projectId } : {}),
      }),
    );
    return { id: page.id };
  },
  // No ZIP import endpoint in Kaneo wiki.
  importZip: (_file: File): Promise<{ created: number; skipped: number }> =>
    Promise.resolve({ created: 0, skipped: 0 }),
  deleteForever: async (id: string) => {
    await run(deletePageFetcher(id));
    return { ok: true };
  },
  restorePage: async (id: string) => {
    await run(restorePageFetcher(id));
    return { ok: true };
  },
  // Position is derived server-side on move; nothing to reindex client-side.
  reindexSiblings: (
    _parentId: string | null,
    _workspaceId?: string,
  ): Promise<{ reindexed: number }> => Promise.resolve({ reindexed: 0 }),
  search: async (q: string): Promise<SearchResult[]> => {
    if (!workspaceId || !q) return [];
    const res = await run(searchPagesFetcher(workspaceId, q, projectId));
    return res.map((r) => ({
      id: r.id,
      title: r.title,
      icon: "",
      snippet: r.snippet,
    }));
  },
  backlinks: async (id: string): Promise<Backlink[]> =>
    (await run(listBacklinksFetcher(id))).map((p) => ({
      id: p.id,
      title: p.title,
      icon: p.icon ?? "",
    })),
  graph: async (): Promise<{ edges: { source: string; target: string }[] }> => {
    if (!workspaceId) return { edges: [] };
    const g = await run(getGraphFetcher(workspaceId, projectId));
    return {
      edges: g.edges.map((e) => ({ source: e.sourceId, target: e.targetId })),
    };
  },

  // ---- Collections --------------------------------------------------------
  getCollection: async (pageId: string): Promise<CollectionConfig> =>
    collectionConfigFrom(await run(getPageFetcher(pageId))),
  presence: (): Promise<{ working: AgentWork[]; freshSeconds: number }> =>
    Promise.resolve({ working: [], freshSeconds: 600 }),
  // Collection rows are child pages; a dedicated rows endpoint is not wired up
  // here, so hand back an empty page.
  collectionRows: (
    _pageId: string,
    _opts: {
      limit?: number;
      offset?: number;
      filters?: {
        property: string;
        op?: string;
        value: string;
        values?: string[];
        value2?: string;
      }[];
      sort?: { property: string; dir: "asc" | "desc" } | null;
      today?: string;
    } = {},
  ): Promise<{
    rows: {
      id: string;
      title: string;
      icon: string;
      cover: string;
      position: number;
      props: Record<string, unknown>;
      tags?: string[];
    }[];
    total: number;
    offset: number;
    limit: number;
  }> =>
    Promise.resolve({ rows: [], total: 0, offset: 0, limit: _opts.limit ?? 0 }),
  putCollection: async (
    pageId: string,
    config: Partial<CollectionConfig>,
  ): Promise<CollectionConfig> =>
    collectionConfigFrom(
      await run(
        updateCollectionFetcher(pageId, {
          schema: config.schema as unknown[] | undefined,
          views: config.views as unknown[] | undefined,
        }),
      ),
    ),

  // No activity/audit log surfaced through the wiki embed.
  audit: (
    _before?: number,
    _pageId?: string,
  ): Promise<import("./types").AuditEntry[]> => Promise.resolve([]),

  // ---- Revisions ----------------------------------------------------------
  listRevisions: async (pageId: string): Promise<Revision[]> =>
    (await run(listRevisionsFetcher(pageId))).map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      authorName: r.authorName,
      title: r.title,
    })),
  getRevision: async (
    _pageId: string,
    revId: string,
  ): Promise<{
    title: string;
    content: unknown[];
    createdAt: string;
    authorName: string;
  }> => {
    const r = await run(
      callJson<WikiRevision>(
        client.wiki.revisions[":revisionId"].$get({
          param: { revisionId: revId },
        }),
      ),
    );
    return {
      title: r.title,
      content: blocksFromContent(r.content),
      createdAt: r.createdAt,
      authorName: r.authorName,
    };
  },
  restoreRevision: async (pageId: string, revId: string) => {
    await run(restoreRevisionFetcher(pageId, revId));
    return { ok: true };
  },

  // ---- Comments -----------------------------------------------------------
  listComments: async (pageId: string): Promise<Comment[]> =>
    (await run(listCommentsFetcher(pageId))).map(toSaltComment),
  // No workspace-wide comment counters endpoint.
  commentCounts: (_workspaceId: string): Promise<Record<string, number>> =>
    Promise.resolve({}),
  createComment: async (
    pageId: string,
    body: string,
    blockId = "",
    anchor?: CommentAnchor,
  ) => {
    const c = await run(
      createCommentFetcher(pageId, {
        body,
        blockId: blockId || undefined,
        anchor: (anchor ?? undefined) as Record<string, unknown> | undefined,
      }),
    );
    return { id: c.id };
  },
  resolveComment: async (id: string, resolved: boolean) => {
    await run(
      callJson<WikiComment>(
        client.wiki.comments[":commentId"].$patch({
          param: { commentId: id },
          json: { resolved },
        }),
      ),
    );
    return { ok: true };
  },
  deleteComment: async (id: string) => {
    await run(
      callJson<WikiComment>(
        client.wiki.comments[":commentId"].$delete({
          param: { commentId: id },
        }),
      ),
    );
    return { ok: true };
  },

  // ---- Notes --------------------------------------------------------------
  pageNotes: async (pageId: string): Promise<import("./types").PageNote[]> =>
    (await run(listNotesFetcher(pageId))).map((n: WikiNote) => ({
      id: n.id,
      body: n.body,
      author: n.authorName,
      agent: n.agent || undefined,
      label: n.label || undefined,
      createdAt: n.createdAt,
    })),
  addNote: async (pageId: string, body: string) => {
    const n = await run(createNoteFetcher(pageId, { body }));
    return { id: n.id };
  },
  // Kaneo notes are append-only with no bulk-clear endpoint.
  clearNotes: (_pageId: string): Promise<{ ok: boolean; removed: number }> =>
    Promise.resolve({ ok: true, removed: 0 }),

  // ---- Tags (stubbed: no tag-colour store in Kaneo wiki) ------------------
  listTags: (): Promise<{ tag: string; count: number }[]> =>
    Promise.resolve([]),
  tagColors: (_workspaceId: string): Promise<Record<string, string>> =>
    Promise.resolve({}),
  setTagColor: (
    _workspaceId: string,
    _tag: string,
    _color: string,
  ): Promise<{ ok: boolean }> => Promise.resolve({ ok: true }),

  // ---- Workspaces ---------------------------------------------------------
  listWorkspaces: (): Promise<Workspace[]> =>
    Promise.resolve([
      { id: workspaceId, name: "Wiki", role: "admin", icon: "", image: "" },
    ]),
  createWorkspace: (name: string, fromWorkspace?: string) =>
    req<Workspace>("/api/workspaces", {
      method: "POST",
      body: JSON.stringify(fromWorkspace ? { name, fromWorkspace } : { name }),
    }),
  oauthRequestInfo: (clientId: string) =>
    req<{
      clientName: string;
      clientId: string;
      workspaces: { id: string; name: string }[];
      instanceName: string;
      host: string;
    }>("/api/oauth/request?client_id=" + encodeURIComponent(clientId)),
  oauthApprove: (body: {
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    codeChallengeMethod: string;
    scope: string;
    resource: string;
    allWorkspaces: boolean;
    workspaces: string[];
  }) =>
    req<{ code: string }>("/api/oauth/approve", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  oauthGrants: () => req<import("./types").OAuthGrant[]>("/api/oauth/grants"),
  revokeGrant: (id: string) =>
    req<{ ok: boolean }>("/api/oauth/grants/" + id, { method: "DELETE" }),

  library: () => req<import("./types").BlueprintEntry[]>("/api/library"),
  useBlueprint: (id: string, name: string) =>
    req<{ workspaceId: string; name: string }>(`/api/library/${id}`, {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  deleteWorkspace: (id: string, confirm: string) =>
    req<{ ok: boolean }>(`/api/workspaces/${id}`, {
      method: "DELETE",
      body: JSON.stringify({ confirm }),
    }),
  updateWorkspace: (
    id: string,
    patch: Partial<{
      name: string;
      icon: string;
      image: string;
      autoJoin: boolean;
      agentAccess: string;
      treeMode: string;
    }>,
  ) =>
    req<{ ok: boolean }>(`/api/workspaces/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  setWorkspaceRules: (id: string, rules: string) =>
    req<{ ok: boolean }>(`/api/workspaces/${id}/rules`, {
      method: "PUT",
      body: JSON.stringify({ rules }),
    }),
  dismissRulesProposal: (id: string) =>
    req<{ ok: boolean }>(`/api/workspaces/${id}/rules-proposal`, {
      method: "DELETE",
    }),
  // No workspace file index in Kaneo wiki.
  listFiles: (_scope: {
    workspace?: string;
    under?: string;
  }): Promise<import("./types").SaltFile[]> => Promise.resolve([]),
  addWorkspaceMember: (
    workspaceId: string,
    email: string,
    role: "admin" | "member" | "viewer",
  ) =>
    req<{ ok: boolean }>(`/api/workspaces/${workspaceId}/members`, {
      method: "POST",
      body: JSON.stringify({ email, role }),
    }),
  // Member directory lives on the Kaneo side; Salt's person pickers fall back
  // to empty gracefully.
  listMembers: (
    _workspaceId: string,
  ): Promise<
    {
      userId: string;
      name: string;
      email: string;
      role: "admin" | "member" | "viewer";
      color: string;
      avatar: string;
    }[]
  > => Promise.resolve([]),
  updateMember: (
    workspaceId: string,
    userId: string,
    role: "admin" | "member" | "viewer",
  ) =>
    req<{ ok: boolean }>(`/api/workspaces/${workspaceId}/members/${userId}`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),
  removeMember: (workspaceId: string, userId: string, confirmPrivate = false) =>
    req<{ ok: boolean }>(
      `/api/workspaces/${workspaceId}/members/${userId}${confirmPrivate ? "?confirmPrivate=1" : ""}`,
      { method: "DELETE" },
    ),

  // ---- Sharing ------------------------------------------------------------
  sharePage: async (id: string, _expiresInDays = 0, _password = "") => {
    const s = await run(createShareFetcher(id));
    return {
      token: s.token,
      url: `${window.location.origin}/wiki/share/${s.token}`,
    };
  },
  unsharePage: async (id: string) => {
    await run(revokeShareFetcher(id));
    return { ok: true };
  },

  publicBase: () => req<{ base: string }>("/api/public-base"),

  formShareStatus: (collectionId: string) =>
    req<{ shared: boolean }>(`/api/collections/${collectionId}/form-share`),
  createFormShare: (collectionId: string) =>
    req<{ token: string; url: string }>(
      `/api/collections/${collectionId}/form-share`,
      { method: "POST", body: "{}" },
    ),
  deleteFormShare: (collectionId: string) =>
    req<{ ok: boolean }>(`/api/collections/${collectionId}/form-share`, {
      method: "DELETE",
    }),
  publicFormConfig: (token: string) =>
    req<import("./types").PublicFormConfig>(`/api/public/form/${token}`),
  publicFormSubmit: (
    token: string,
    title: string,
    props: Record<string, unknown>,
  ) =>
    req<{ ok: boolean }>(`/api/public/form/${token}/submit`, {
      method: "POST",
      body: JSON.stringify({ title, props }),
    }),

  // ---- Favorites (Kaneo-backed) ------------------------------------------
  listFavorites: async (): Promise<string[]> => {
    if (!workspaceId) return [];
    return (await run(listFavoritesFetcher(workspaceId, projectId))).map(
      (p) => p.id,
    );
  },
  addFavorite: async (pageId: string) => {
    await run(toggleFavoriteFetcher(pageId, false));
    return { ok: true };
  },
  removeFavorite: async (pageId: string) => {
    await run(toggleFavoriteFetcher(pageId, true));
    return { ok: true };
  },

  // ---- Export / upload ----------------------------------------------------
  exportText: async (id: string): Promise<string> =>
    (await run(exportPageFetcher(id))).markdown,

  download: (url: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
  },

  uploadMaxBytes: 50 * 1024 * 1024,

  upload: (file: File, pageId?: string): Promise<string> =>
    new Promise((resolve, reject) => {
      if (file.size > api.uploadMaxBytes) {
        reject(
          new ApiError(
            t("File too large ({size}), 50 MB max.", {
              size: formatBytes(file.size),
            }),
            413,
            "file_too_large",
          ),
        );
        return;
      }
      const fd = new FormData();
      fd.append("file", file);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `/api/upload${pageId ? `?page=${pageId}` : ""}`);
      const emit = (p: number) =>
        window.dispatchEvent(
          new CustomEvent("salt:upload-progress", { detail: p }),
        );
      emit(0);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) emit(e.loaded / e.total);
      };
      const finish = () => window.dispatchEvent(new Event("salt:upload-done"));
      xhr.onload = () => {
        finish();
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve((JSON.parse(xhr.responseText) as { url: string }).url);
          } catch {
            reject(new ApiError(t("Upload failed"), xhr.status));
          }
          return;
        }
        if (xhr.status === 401) {
          window.dispatchEvent(new Event("salt:unauthorized"));
          return reject(new ApiError("unauthorized", 401, "session_expired"));
        }
        let msg =
          xhr.status === 413
            ? t("The file is too large for this instance.")
            : t("Upload failed");
        let code = "";
        try {
          const body = JSON.parse(xhr.responseText) as {
            error?: string;
            code?: string;
          };
          msg = body.error ?? msg;
          code = body.code ?? "";
        } catch {
          /* not a JSON response (a proxy's error page, say) */
        }
        reject(new ApiError(msg, xhr.status, code));
      };
      xhr.onerror = () => {
        finish();
        reject(
          new ApiError(t("Upload failed: no connection to the server."), 0),
        );
      };
      xhr.send(fd);
    }),
};
