import { AlignLeft, ImageIcon, Smile, Upload, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useUpdateWikiPageMeta } from "@/hooks/mutations/wiki/use-wiki-mutations";
import { cn } from "@/lib/cn";
import type { WikiPage } from "@/types/wiki";

const COVER_GRADIENTS = [
  "gradient:linear-gradient(120deg,#4fa872,#2f7d4f)",
  "gradient:linear-gradient(120deg,#6aa9e0,#3b6fb5)",
  "gradient:linear-gradient(120deg,#e0c56a,#b58a3b)",
  "gradient:linear-gradient(120deg,#b07de0,#7d4fb0)",
  "gradient:linear-gradient(120deg,#e0846a,#c4554d)",
  "gradient:linear-gradient(120deg,#6ad0d0,#3ba0a8)",
  "gradient:linear-gradient(120deg,#ffd3a5,#fd6585)",
  "gradient:linear-gradient(120deg,#a8edea,#5b86e5)",
  "gradient:linear-gradient(120deg,#f6d365,#fda085)",
  "gradient:linear-gradient(120deg,#d4fc79,#4a934a)",
  "gradient:linear-gradient(120deg,#e0c3fc,#8e63c9)",
  "gradient:linear-gradient(120deg,#f5efe6,#b8a389)",
  "gradient:linear-gradient(120deg,#fbc2eb,#a18cd1)",
  "gradient:linear-gradient(120deg,#fddb92,#d1858c)",
  "gradient:linear-gradient(120deg,#9be2d5,#2c7a7b)",
  "gradient:linear-gradient(120deg,#c9d6ff,#5c6bc0)",
  "gradient:linear-gradient(135deg,#ffecd2,#fcb69f 55%,#e0846a)",
  "gradient:linear-gradient(135deg,#a1c4fd,#c2e9fb 45%,#6aa9e0)",
  "gradient:linear-gradient(120deg,#ff2d60,#ff8a2d 25%,#ffd12d 45%,#22c55e 62%,#3b82f6 80%,#9333ea)",
  "gradient:linear-gradient(120deg,#22c55e,#3b82f6 55%,#9333ea)",
  "gradient:linear-gradient(120deg,#ffd12d,#ff8a2d 45%,#ff2d60)",
  "gradient:linear-gradient(120deg,#22d3ee,#3b82f6 50%,#9333ea)",
];

const QUICK_EMOJIS = [
  "📄",
  "📝",
  "💡",
  "🚀",
  "🎯",
  "📚",
  "🧠",
  "✨",
  "🔥",
  "⭐",
  "🧩",
  "🛠️",
  "🌱",
  "🧭",
  "📌",
  "💬",
];

function coverStyle(cover: string): CSSProperties {
  if (cover.startsWith("gradient:")) {
    return { background: cover.slice("gradient:".length) };
  }
  return {
    backgroundImage: `url(${cover})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
  };
}

type WikiPageHeadProps = {
  workspaceId: string;
  page: WikiPage;
  canEdit: boolean;
  onTitleEnter?: () => void;
};

export default function WikiPageHead({
  workspaceId,
  page,
  canEdit,
  onTitleEnter,
}: WikiPageHeadProps) {
  const { t } = useTranslation();
  const updateMeta = useUpdateWikiPageMeta(workspaceId);

  const [title, setTitle] = useState(page.title);
  const [icon, setIcon] = useState(page.icon || "");
  const [cover, setCover] = useState(page.cover || "");
  const [description, setDescription] = useState(page.description || "");
  const [tags, setTags] = useState<string[]>(page.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const [showDesc, setShowDesc] = useState(Boolean(page.description));
  const [coverMenuOpen, setCoverMenuOpen] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);

  const titleRef = useRef<HTMLTextAreaElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const coverMenuRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setTitle(page.title);
    setIcon(page.icon || "");
    setCover(page.cover || "");
    setDescription(page.description || "");
    setTags(page.tags ?? []);
    setShowDesc(Boolean(page.description));
  }, [page.id, page.title, page.icon, page.cover, page.description, page.tags]);

  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [title]);

  useEffect(() => {
    if (!coverMenuOpen) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (target?.closest?.("[data-wiki-cover-trigger]")) return;
      if (coverMenuRef.current && !coverMenuRef.current.contains(target)) {
        setCoverMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [coverMenuOpen]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const saveMeta = (patch: {
    title?: string;
    icon?: string;
    cover?: string;
    description?: string;
    tags?: string[];
  }) => {
    if (!canEdit) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      updateMeta.mutate({ pageId: page.id, input: patch });
    }, 350);
  };

  const setCoverValue = (value: string) => {
    setCover(value);
    setCoverMenuOpen(false);
    saveMeta({ cover: value });
  };

  const onCoverFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setCoverValue(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const addTag = (raw?: string) => {
    const next = (raw ?? tagDraft).trim().replace(/^#/, "");
    if (!next) return;
    if (tags.includes(next)) {
      setTagDraft("");
      return;
    }
    const updated = [...tags, next];
    setTags(updated);
    setTagDraft("");
    saveMeta({ tags: updated });
  };

  const removeTag = (tag: string) => {
    const updated = tags.filter((item) => item !== tag);
    setTags(updated);
    saveMeta({ tags: updated });
  };

  const showAdders =
    canEdit && (!icon || !cover || (!showDesc && !description));

  const coverMenu = coverMenuOpen ? (
    <div
      ref={coverMenuRef}
      className="absolute z-30 mt-2 w-72 rounded-lg border bg-popover p-2 shadow-lg"
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mb-2 w-full justify-start gap-2"
        onClick={() => coverInputRef.current?.click()}
      >
        <Upload className="size-3.5" />
        {t("wiki:uploadImage", { defaultValue: "Upload image" })}
      </Button>
      <div className="grid grid-cols-4 gap-1.5">
        {COVER_GRADIENTS.map((gradient) => (
          <button
            key={gradient}
            type="button"
            className="h-10 rounded-md border border-border/60"
            style={{ background: gradient.slice("gradient:".length) }}
            onClick={() => setCoverValue(gradient)}
            aria-label={t("wiki:cover", { defaultValue: "Cover" })}
          />
        ))}
      </div>
    </div>
  ) : null;

  return (
    <div className={cn("wiki-page-body", cover && "has-cover")}>
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onCoverFile}
      />

      {cover ? (
        <div className="wiki-page-cover group" style={coverStyle(cover)}>
          {canEdit ? (
            <div className="absolute right-3 top-3 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              <Button
                type="button"
                size="xs"
                variant="secondary"
                data-wiki-cover-trigger
                onClick={() => setCoverMenuOpen((open) => !open)}
              >
                {t("wiki:changeCover", { defaultValue: "Change cover" })}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="secondary"
                onClick={() => setCoverValue("")}
              >
                {t("wiki:remove", { defaultValue: "Remove" })}
              </Button>
            </div>
          ) : null}
          {canEdit && coverMenuOpen ? (
            <div className="absolute right-3 top-12">{coverMenu}</div>
          ) : null}
        </div>
      ) : null}

      <div
        className={cn(
          "wiki-page-icon-row",
          page.type === "collection" && "is-collection",
        )}
      >
        {icon ? (
          <button
            type="button"
            className="wiki-page-icon"
            disabled={!canEdit}
            onClick={() => canEdit && setIconPickerOpen((open) => !open)}
          >
            {icon}
          </button>
        ) : null}
        {iconPickerOpen ? (
          <div className="absolute left-0 top-16 z-30 w-64 rounded-lg border bg-popover p-2 shadow-lg">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("wiki:emoji", { defaultValue: "Emoji" })}
              </span>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => {
                  setIcon("");
                  setIconPickerOpen(false);
                  saveMeta({ icon: "" });
                }}
              >
                <X className="size-3.5" />
              </Button>
            </div>
            <div className="grid grid-cols-8 gap-1">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="rounded-md p-1.5 text-lg hover:bg-accent"
                  onClick={() => {
                    setIcon(emoji);
                    setIconPickerOpen(false);
                    saveMeta({ icon: emoji });
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div
        className={cn(
          "wiki-page-head",
          cover && "with-cover",
          page.type === "collection" && "is-collection",
        )}
      >
        <textarea
          ref={titleRef}
          className="wiki-page-title"
          value={title}
          readOnly={!canEdit}
          placeholder={t("wiki:untitled")}
          rows={1}
          onChange={(event) => {
            setTitle(event.target.value);
            saveMeta({ title: event.target.value });
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onTitleEnter?.();
            }
          }}
        />

        {showAdders ? (
          <div className="relative mt-2 flex flex-wrap gap-1">
            {!icon ? (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="gap-1 text-muted-foreground"
                onClick={() => setIconPickerOpen((open) => !open)}
              >
                <Smile className="size-3.5" />
                {t("wiki:emoji", { defaultValue: "Emoji" })}
              </Button>
            ) : null}
            {!cover ? (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="gap-1 text-muted-foreground"
                data-wiki-cover-trigger
                onClick={() => setCoverMenuOpen((open) => !open)}
              >
                <ImageIcon className="size-3.5" />
                {t("wiki:cover", { defaultValue: "Cover" })}
              </Button>
            ) : null}
            {!showDesc && !description ? (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="gap-1 text-muted-foreground"
                onClick={() => setShowDesc(true)}
              >
                <AlignLeft className="size-3.5" />
                {t("wiki:description", { defaultValue: "Description" })}
              </Button>
            ) : null}
            {!cover && coverMenu}
          </div>
        ) : null}

        {showDesc || description ? (
          <div className="mt-3">
            {canEdit ? (
              <textarea
                className="wiki-page-description"
                value={description}
                placeholder={t("wiki:addDescription", {
                  defaultValue: "Add a description…",
                })}
                rows={1}
                autoFocus={showDesc && !description}
                onChange={(event) => {
                  const value = event.target.value;
                  setDescription(value);
                  event.target.style.height = "auto";
                  event.target.style.height = `${event.target.scrollHeight}px`;
                  saveMeta({ description: value });
                }}
                onBlur={(event) => {
                  if (!event.target.value.trim()) setShowDesc(false);
                }}
                ref={(el) => {
                  if (!el) return;
                  el.style.height = "auto";
                  el.style.height = `${el.scrollHeight}px`;
                }}
              />
            ) : (
              <p className="wiki-page-description">{description}</p>
            )}
          </div>
        ) : null}

        {canEdit || tags.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-xs"
              >
                #{tag}
                {canEdit ? (
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => removeTag(tag)}
                  >
                    <X className="size-3" />
                  </button>
                ) : null}
              </span>
            ))}
            {canEdit ? (
              <input
                className="min-w-[7rem] border-0 bg-transparent px-1 py-0.5 text-xs outline-none placeholder:text-muted-foreground"
                value={tagDraft}
                placeholder={
                  tags.length
                    ? t("wiki:addTagShort", { defaultValue: "+ Tag" })
                    : t("wiki:addTag", { defaultValue: "+ Add a tag" })
                }
                onChange={(event) => setTagDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === ",") {
                    event.preventDefault();
                    addTag();
                  } else if (
                    event.key === "Backspace" &&
                    !tagDraft &&
                    tags.length
                  ) {
                    removeTag(tags[tags.length - 1]!);
                  }
                }}
                onBlur={() => addTag()}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
