import type { AdminClient } from "../shopify/graphql";

export const THEME_EMBED_QUERY = `#graphql
  query KbThemeEmbed {
    themes(first: 1, roles: [MAIN]) {
      nodes {
        id
        name
        files(filenames: ["config/settings_data.json"], first: 1) {
          nodes {
            body {
              ... on OnlineStoreThemeFileBodyText { content }
            }
          }
        }
      }
    }
  }`;

export interface EmbedStatus {
  theme: string | null;
  /** true : activé ; false : désactivé ou absent ; null : impossible à vérifier (droit manquant…). */
  enabled: boolean | null;
  error?: string;
}

/** Retire les commentaires /* … *\/ que Shopify place en tête de settings_data.json. */
export function stripJsonComments(text: string): string {
  return text.replace(/^﻿?\s*\/\*[\s\S]*?\*\/\s*/, "");
}

/** Cherche le bloc « app-embed » de l'application dans settings_data.json. */
export function embedEnabledIn(settingsJson: string, handle = "app-embed"): boolean {
  const data = JSON.parse(stripJsonComments(settingsJson)) as { current?: unknown };
  const current = typeof data.current === "object" && data.current ? (data.current as { blocks?: Record<string, { type?: string; disabled?: boolean }> }) : {};
  return Object.values(current.blocks ?? {}).some((b) => typeof b.type === "string" && b.type.startsWith("shopify://apps/") && b.type.includes(`/blocks/${handle}/`) && b.disabled !== true);
}

export async function themeEmbedStatus(client: AdminClient): Promise<EmbedStatus> {
  try {
    const data = await client.request<{ themes: { nodes: { name: string; files: { nodes: { body: { content?: string } }[] } }[] } }>(THEME_EMBED_QUERY);
    const theme = data.themes.nodes[0];
    if (!theme) return { theme: null, enabled: null, error: "Aucun thème publié" };
    const content = theme.files.nodes[0]?.body.content;
    if (!content) return { theme: theme.name, enabled: null, error: "settings_data.json illisible" };
    return { theme: theme.name, enabled: embedEnabledIn(content) };
  } catch (e) {
    return { theme: null, enabled: null, error: e instanceof Error ? e.message.slice(0, 200) : "Erreur" };
  }
}
