import { DEFAULT_ROLE_NAMES, defaultRolePayloads } from "@kaneo/permissions";
import { inArray } from "drizzle-orm";
import db, { schema } from "../database";

/**
 * Merge the `wiki` resource into existing seeded default role payloads so
 * workspaces created before wiki still grant the built-in actions.
 */
export async function seedWikiRolePermissions() {
  try {
    const rows = await db
      .select({
        id: schema.workspaceRoleTable.id,
        role: schema.workspaceRoleTable.role,
        permission: schema.workspaceRoleTable.permission,
      })
      .from(schema.workspaceRoleTable)
      .where(
        inArray(
          schema.workspaceRoleTable.role,
          DEFAULT_ROLE_NAMES as unknown as string[],
        ),
      );

    const now = new Date();
    let updated = 0;

    for (const row of rows) {
      const name = row.role as (typeof DEFAULT_ROLE_NAMES)[number];
      if (!DEFAULT_ROLE_NAMES.includes(name)) continue;

      let parsed: Record<string, string[]> = {};
      try {
        parsed = JSON.parse(row.permission) as Record<string, string[]>;
      } catch {
        parsed = {};
      }

      const desired = defaultRolePayloads[name].wiki ?? [];
      const current = parsed.wiki;
      const same =
        Array.isArray(current) &&
        current.length === desired.length &&
        desired.every((action) => current.includes(action));
      if (same) continue;

      parsed.wiki = [...desired];
      await db
        .update(schema.workspaceRoleTable)
        .set({
          permission: JSON.stringify(parsed),
          updatedAt: now,
        })
        .where(inArray(schema.workspaceRoleTable.id, [row.id]));
      updated += 1;
    }

    if (updated > 0) {
      console.log(
        `✅ Merged wiki permissions into ${updated} workspace role(s).`,
      );
    }
  } catch (error) {
    console.error("Failed to seed wiki role permissions:", error);
  }
}
