import { inArray } from "drizzle-orm";
import db from "../database";
import { wikiPageLinkTable, wikiPageTable } from "../database/schema";

type CollectionPropDef = {
  id: string;
  type?: string;
  relation?: { propId?: string; pageId?: string };
  formula?: string;
  rollup?: {
    propId: string;
    fn: "count" | "sum" | "avg" | "min" | "max";
  };
};

type WikiRow = {
  id: string;
  props: Record<string, unknown>;
};

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function evalFormula(formula: string, props: Record<string, unknown>): unknown {
  const replaced = formula.replace(/\{([^}]+)\}/g, (_match, propId: string) => {
    const value = toNumber(props[propId.trim()]);
    return value === null ? "0" : String(value);
  });

  if (!/^[\d\s+\-*/().]+$/.test(replaced)) {
    return null;
  }

  try {
    // eslint-disable-next-line no-new-func
    const result = Function(`"use strict"; return (${replaced});`)();
    return typeof result === "number" && Number.isFinite(result)
      ? result
      : null;
  } catch {
    return null;
  }
}

function rollupAggregate(
  values: number[],
  fn: CollectionPropDef["rollup"] extends infer R
    ? R extends { fn: infer F }
      ? F
      : never
    : never,
): number | null {
  if (values.length === 0) {
    return fn === "count" ? 0 : null;
  }
  switch (fn) {
    case "count":
      return values.length;
    case "sum":
      return values.reduce((a, b) => a + b, 0);
    case "avg":
      return values.reduce((a, b) => a + b, 0) / values.length;
    case "min":
      return Math.min(...values);
    case "max":
      return Math.max(...values);
    default:
      return null;
  }
}

async function loadRelationTargets(
  rowIds: string[],
  relationPropIds: string[],
): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  for (const id of rowIds) {
    map.set(id, []);
  }

  if (rowIds.length === 0) return map;

  const links = await db
    .select({
      sourceId: wikiPageLinkTable.sourceId,
      targetId: wikiPageLinkTable.targetId,
    })
    .from(wikiPageLinkTable)
    .where(inArray(wikiPageLinkTable.sourceId, rowIds));

  for (const link of links) {
    const current = map.get(link.sourceId) ?? [];
    current.push(link.targetId);
    map.set(link.sourceId, current);
  }

  for (const rowId of rowIds) {
    // props may also store relation arrays under prop ids
    void relationPropIds;
    const _row = rowId;
  }

  return map;
}

export async function applyDerivedProps(
  rows: WikiRow[],
  schema: unknown[],
): Promise<WikiRow[]> {
  const propDefs = (schema ?? []) as CollectionPropDef[];
  const relationDefs = propDefs.filter(
    (p) => p.type === "relation" || p.relation,
  );
  const formulaDefs = propDefs.filter((p) => p.type === "formula" && p.formula);
  const rollupDefs = propDefs.filter((p) => p.type === "rollup" && p.rollup);

  if (
    formulaDefs.length === 0 &&
    rollupDefs.length === 0 &&
    relationDefs.length === 0
  ) {
    return rows;
  }

  const relationMap = await loadRelationTargets(
    rows.map((r) => r.id),
    relationDefs.map((d) => d.id),
  );

  for (const def of relationDefs) {
    for (const row of rows) {
      const fromLinks = relationMap.get(row.id) ?? [];
      const fromProps = row.props[def.id];
      const fromPropArray = Array.isArray(fromProps)
        ? fromProps.filter((v): v is string => typeof v === "string")
        : [];
      row.props[def.id] = [...new Set([...fromLinks, ...fromPropArray])];
    }
  }

  let relatedPages: Map<string, Record<string, unknown>> = new Map();
  if (rollupDefs.length > 0) {
    const relatedIds = new Set<string>();
    for (const row of rows) {
      for (const def of relationDefs) {
        const ids = row.props[def.id];
        if (Array.isArray(ids)) {
          for (const id of ids) {
            if (typeof id === "string") relatedIds.add(id);
          }
        }
      }
    }
    if (relatedIds.size > 0) {
      const related = await db
        .select({ id: wikiPageTable.id, props: wikiPageTable.props })
        .from(wikiPageTable)
        .where(inArray(wikiPageTable.id, [...relatedIds]));
      relatedPages = new Map(related.map((p) => [p.id, p.props]));
    }
  }

  for (const row of rows) {
    for (const def of formulaDefs) {
      if (def.formula) {
        row.props[def.id] = evalFormula(def.formula, row.props);
      }
    }

    for (const def of rollupDefs) {
      const rollup = def.rollup;
      if (!rollup) continue;
      const relationId =
        relationDefs.find((r) => r.id === def.relation?.propId)?.id ??
        relationDefs[0]?.id;
      const relatedIds = relationId
        ? (row.props[relationId] as unknown)
        : undefined;
      const ids = Array.isArray(relatedIds)
        ? relatedIds.filter((v): v is string => typeof v === "string")
        : [];
      const values: number[] = [];
      for (const id of ids) {
        const props = relatedPages.get(id);
        if (!props) continue;
        const num = toNumber(props[rollup.propId]);
        if (num !== null) values.push(num);
      }
      row.props[def.id] = rollupAggregate(values, rollup.fn);
    }
  }

  return rows;
}
