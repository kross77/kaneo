import { createHmac, timingSafeEqual } from "node:crypto";

export const SENTRY_WEBHOOK_PATH = "/api/webhooks/sentry";

function trim(value) {
  return typeof value === "string" ? value.trim() : "";
}

function signaturesMatch(actual, expected) {
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Sentry signs the raw body with HMAC-SHA256 hex using the Client Secret. */
export function verifySentrySignature(rawBody, signatureHeader, secret) {
  const signature = trim(signatureHeader);
  const key = trim(secret);
  if (!signature || !key) return false;
  const digest = createHmac("sha256", key).update(rawBody).digest("hex");
  return signaturesMatch(signature, digest);
}

function formatDay(iso) {
  if (!iso || typeof iso !== "string") return "—";
  const day = iso.slice(0, 10);
  return day || iso;
}

function mapPriority(issue, { feedback = false } = {}) {
  if (feedback) return "medium";
  const raw = String(issue?.priority ?? issue?.level ?? "").toLowerCase();
  if (raw === "fatal" || raw === "urgent") return "urgent";
  if (raw === "high" || raw === "error") return "high";
  if (raw === "medium" || raw === "warning") return "medium";
  if (raw === "low" || raw === "info") return "low";
  return "medium";
}

function culpritLabel(culprit) {
  const value = trim(culprit);
  if (!value) return null;
  if (value === "user") return null;
  if (value.startsWith("/")) return `- Page: \`${value}\``;
  if (value.startsWith("http")) return `- Page: ${value}`;
  return `- Location: \`${value}\``;
}

export function isFeedbackIssue(issue) {
  const category = String(
    issue?.issueCategory ?? issue?.issue_category ?? "",
  ).toLowerCase();
  const type = String(
    issue?.issueType ?? issue?.issue_type ?? "",
  ).toLowerCase();
  const title = String(issue?.title ?? "");
  return (
    category === "feedback" ||
    type === "feedback" ||
    title.startsWith("User Feedback:")
  );
}

function feedbackMessage(issue) {
  return (
    trim(issue?.metadata?.value) ||
    trim(issue?.metadata?.message) ||
    trim(issue?.feedback?.message) ||
    trim(issue?.contexts?.feedback?.message) ||
    trim(issue?.message) ||
    ""
  );
}

function feedbackContact(issue) {
  const email =
    trim(issue?.metadata?.contact_email) ||
    trim(issue?.feedback?.contact_email) ||
    trim(issue?.contexts?.feedback?.contact_email) ||
    trim(issue?.user?.email) ||
    trim(issue?.reporter?.email) ||
    "";
  const name =
    trim(issue?.metadata?.name) ||
    trim(issue?.feedback?.name) ||
    trim(issue?.contexts?.feedback?.name) ||
    trim(issue?.user?.name) ||
    trim(issue?.user?.username) ||
    trim(issue?.reporter?.name) ||
    "";
  return { email, name };
}

function feedbackPageUrl(issue) {
  const culprit = trim(issue?.culprit);
  return (
    trim(issue?.metadata?.url) ||
    trim(issue?.feedback?.url) ||
    trim(issue?.contexts?.feedback?.url) ||
    trim(issue?.request?.url) ||
    (culprit.startsWith("http") ? culprit : "")
  );
}

export function buildTaskFromSentryIssue(issue) {
  const shortId = trim(issue?.shortId) || trim(issue?.id) || "SENTRY";
  const feedback = isFeedbackIssue(issue);
  const titleText = trim(issue?.title) || "Untitled Sentry issue";
  const webUrl =
    trim(issue?.permalink) || trim(issue?.web_url) || trim(issue?.webUrl) || "";
  const projectSlug = trim(issue?.project?.slug) || "unknown";

  if (feedback) {
    const { email, name } = feedbackContact(issue);
    const message = feedbackMessage(issue);
    const pageUrl = feedbackPageUrl(issue);
    const reporter =
      name && email ? `${name} ${email}` : name || email || "anonymous";
    const lines = [
      `**Sentry User Feedback**`,
      "",
      `**Reporter:** ${reporter}`,
      "",
    ];
    if (message) {
      lines.push("**Message:**", message, "");
    }
    lines.push(`- Project: ${projectSlug}`);
    if (pageUrl) lines.push(`- Page: ${pageUrl}`);
    lines.push(
      `- First seen: ${formatDay(issue?.firstSeen)}`,
      `- Last seen: ${formatDay(issue?.lastSeen)}`,
      "",
    );
    if (webUrl) lines.push(webUrl);

    return {
      shortId,
      title: `${shortId}: ${titleText}`.slice(0, 500),
      description: lines.join("\n"),
      priority: mapPriority(issue, { feedback: true }),
      status: "to-do",
      kind: "feedback",
    };
  }

  const status = trim(issue?.status) || "unresolved";
  const substatus = trim(issue?.substatus);
  const statusLine = substatus
    ? `**Sentry:** ${status} (${substatus})`
    : `**Sentry:** ${status}`;

  const lines = [
    statusLine,
    "",
    `- Project: ${projectSlug}`,
    `- Events: ${issue?.count ?? "—"}`,
    `- Users: ${issue?.userCount ?? "—"}`,
  ];
  const place = culpritLabel(issue?.culprit);
  if (place) lines.push(place);
  lines.push(
    `- First seen: ${formatDay(issue?.firstSeen)}`,
    `- Last seen: ${formatDay(issue?.lastSeen)}`,
    "",
  );
  if (webUrl) lines.push(webUrl);

  return {
    shortId,
    title: `${shortId}: ${titleText}`.slice(0, 500),
    description: lines.join("\n"),
    priority: mapPriority(issue),
    status: "to-do",
    kind: "error",
  };
}

/**
 * Normalize issue-like objects from issue webhooks and event_alert payloads.
 * User Feedback often arrives via alert action (issue.created webhooks may skip FEEDBACK).
 */
export function extractIssueFromPayload(resource, payload) {
  if (resource === "issue") {
    return payload?.data?.issue ?? null;
  }
  if (resource !== "event_alert") return null;

  const event = payload?.data?.event;
  if (payload?.data?.issue) {
    const issue = { ...payload.data.issue };
    if (event?.contexts?.feedback)
      issue.contexts = { feedback: event.contexts.feedback };
    if (event?.user) issue.user = event.user;
    if (event?.request) issue.request = event.request;
    if (event?.metadata) {
      issue.metadata = { ...issue.metadata, ...event.metadata };
    }
    return issue;
  }
  if (!event) return null;

  const feedback = event.contexts?.feedback || null;
  const title =
    trim(event.title) ||
    trim(event.metadata?.title) ||
    trim(feedback?.message)?.slice(0, 120) ||
    trim(event.message) ||
    "Sentry alert";

  return {
    id: event.issue_id || event.issueId,
    shortId: event.metadata?.shortId || event.shortId,
    title: feedback
      ? `User Feedback: ${title.replace(/^User Feedback:\s*/i, "")}`
      : title,
    culprit: feedback?.url || event.culprit,
    permalink: event.web_url || event.webUrl,
    web_url: event.web_url || event.webUrl,
    project:
      typeof event.project === "object"
        ? event.project
        : { slug: String(event.project || "unknown") },
    status: "unresolved",
    substatus: "new",
    count: event.count,
    userCount: event.userCount,
    firstSeen: event.datetime || event.dateCreated,
    lastSeen: event.datetime || event.dateCreated,
    priority: event.tags?.find?.((t) => t.key === "level")?.value,
    level: event.level,
    issueCategory: feedback ? "feedback" : event.issueCategory,
    issueType: feedback ? "feedback" : event.issueType,
    metadata: {
      ...event.metadata,
      ...(feedback
        ? {
            message: feedback.message,
            contact_email: feedback.contact_email,
            name: feedback.name,
            url: feedback.url,
          }
        : {}),
    },
    contexts: feedback ? { feedback } : undefined,
    user: event.user,
    request: event.request,
    feedback,
  };
}

function apiBase(env) {
  const explicit = trim(env.KANEO_API_INTERNAL_URL);
  if (explicit) return explicit.replace(/\/$/, "");
  const port = Number(env.KANEO_API_INTERNAL_PORT || 1337);
  return `http://127.0.0.1:${port}`;
}

async function kaneoFetch(env, path, init = {}) {
  const apiKey = trim(env.KANEO_API_KEY);
  if (!apiKey) {
    throw new Error("KANEO_API_KEY is not configured");
  }
  const response = await fetch(`${apiBase(env)}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text };
  }
  if (!response.ok) {
    const message =
      body?.message || body?.error || text || `HTTP ${response.status}`;
    const error = new Error(`Kaneo API ${response.status}: ${message}`);
    error.status = response.status;
    error.body = body;
    throw error;
  }
  return body;
}

export async function findExistingSentryTask(env, shortId, projectId) {
  const workspaceId = trim(env.KANEO_WORKSPACE_ID);
  if (!workspaceId || !shortId) return null;
  const query = new URLSearchParams({
    q: shortId,
    workspaceId,
  });
  const result = await kaneoFetch(env, `/api/search?${query}`);
  const tasks = Array.isArray(result?.results) ? result.results : [];
  const prefix = `${shortId}:`;
  return (
    tasks.find(
      (item) =>
        item?.type === "task" &&
        item?.projectId === projectId &&
        typeof item?.title === "string" &&
        item.title.startsWith(prefix),
    ) || null
  );
}

export async function createKaneoTaskFromIssue(env, issue) {
  const projectId = trim(env.KANEO_SENTRY_BUGS_PROJECT_ID);
  if (!projectId) {
    throw new Error("KANEO_SENTRY_BUGS_PROJECT_ID is not configured");
  }
  const task = buildTaskFromSentryIssue(issue);
  const existing = await findExistingSentryTask(env, task.shortId, projectId);
  if (existing) {
    return {
      created: false,
      task: existing,
      shortId: task.shortId,
      kind: task.kind,
    };
  }
  const created = await kaneoFetch(
    env,
    `/api/task/${encodeURIComponent(projectId)}`,
    {
      method: "POST",
      body: JSON.stringify({
        title: task.title,
        description: task.description,
        priority: task.priority,
        status: task.status,
      }),
    },
  );
  return {
    created: true,
    task: created,
    shortId: task.shortId,
    kind: task.kind,
  };
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

/**
 * Handle POST /api/webhooks/sentry from a Sentry Internal Integration.
 * Returns true when the request was claimed (even on error responses).
 */
export async function handleSentryWebhook(req, res, url, env = process.env) {
  if (url.pathname !== SENTRY_WEBHOOK_PATH) return false;
  if (req.method === "GET" || req.method === "HEAD") {
    json(res, 200, { ok: true, service: "sentry-to-kaneo" });
    return true;
  }
  if (req.method !== "POST") {
    json(res, 405, { error: "method_not_allowed" });
    return true;
  }

  const urlToken = trim(url.searchParams.get("token"));
  const expectedToken = trim(env.SENTRY_WEBHOOK_TOKEN);
  if (expectedToken && urlToken !== expectedToken) {
    json(res, 401, { error: "invalid_token" });
    return true;
  }

  const rawBuffer = await readRawBody(req);
  const rawBody = rawBuffer.toString("utf8");
  const secret = trim(env.SENTRY_WEBHOOK_SECRET);
  if (secret) {
    const signature = req.headers["sentry-hook-signature"];
    if (!verifySentrySignature(rawBody, signature, secret)) {
      json(res, 401, { error: "invalid_signature" });
      return true;
    }
  } else if (!expectedToken) {
    console.warn(
      "SENTRY_WEBHOOK_SECRET/TOKEN unset — accepting open Sentry webhooks",
    );
  }

  let payload;
  try {
    payload = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    json(res, 400, { error: "invalid_json" });
    return true;
  }

  const resource = trim(req.headers["sentry-hook-resource"]).toLowerCase();
  const action = trim(payload?.action).toLowerCase();

  // Installation / other resources: ack so Sentry marks the integration healthy.
  if (resource && resource !== "issue" && resource !== "event_alert") {
    json(res, 200, { ok: true, ignored: true, resource, action });
    return true;
  }

  const shouldCreate =
    (resource === "issue" && action === "created") ||
    (resource === "event_alert" && action === "triggered");

  const issue = shouldCreate
    ? extractIssueFromPayload(resource, payload)
    : null;
  if (!issue) {
    json(res, 200, { ok: true, ignored: true, resource, action });
    return true;
  }

  try {
    const result = await createKaneoTaskFromIssue(env, issue);
    json(res, 200, {
      ok: true,
      created: result.created,
      kind: result.kind,
      shortId: result.shortId,
      taskId: result.task?.id ?? null,
      taskNumber: result.task?.number ?? result.task?.taskNumber ?? null,
    });
  } catch (error) {
    console.error("sentry→kaneo failed", error);
    json(res, 500, {
      error: "task_create_failed",
      message: error instanceof Error ? error.message : String(error),
    });
  }
  return true;
}
