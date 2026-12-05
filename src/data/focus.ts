import type { Lang } from '../i18n/ui';

export interface FocusArea {
  /** Picks the inline icon in FocusAreas.astro. */
  icon: 'layers' | 'pipeline' | 'spark' | 'plug';
  title: Record<Lang, string>;
  body: Record<Lang, string>;
}

/**
 * The four areas the hero closes with. Each one is backed by talks,
 * repositories or articles listed further down the page - keep it that way:
 *
 * - AI-ready architecture: the multi-org DevOps talks, the Customer 360 talk
 *   and the Partner Mic feature on Agentforce and Data 360.
 * - AI-driven DevOps: the DevOps starter kit, "Automate UI Testing with AI and
 *   UTAM" and the DevOps strategy talks.
 * - Trustworthy agents: "Anti-Patterns in Agentforce" and "An Architect's Guide
 *   to Prompt Engineering".
 * - Agentic interfaces: "Game Over for the UI? The Interface Shift of the
 *   Salesforce Platform".
 *
 * They are named after the capability, never after a product: Salesforce
 * renames its AI line often enough that a tile called after it would go stale
 * on its own. MCP is an open protocol, not a product, so it may appear. Keep
 * the four bodies close in length: tiles of uneven height read worse than
 * tiles with an extra line.
 */
export const focusAreas: FocusArea[] = [
  {
    icon: 'layers',
    title: { en: 'AI-Ready Architecture', de: 'KI-fähige Architektur' },
    body: {
      en: 'Multi-org landscapes and a coherent Customer 360 - data, events and APIs that agents can actually build on.',
      de: 'Multi-Org-Landschaften und ein stimmiges Customer 360 – Daten, Events und APIs, auf denen Agenten wirklich aufbauen.',
    },
  },
  {
    icon: 'pipeline',
    title: { en: 'AI-Driven DevOps', de: 'KI-getriebenes DevOps' },
    body: {
      en: 'Pipelines where AI writes tests, reviews changes and prepares releases - with quality gates teams still own.',
      de: 'Pipelines, in denen KI Tests schreibt, Änderungen prüft und Releases vorbereitet – mit Quality Gates in Teamhand.',
    },
  },
  {
    icon: 'spark',
    title: { en: 'Trustworthy AI Agents', de: 'Vertrauenswürdige KI-Agenten' },
    body: {
      en: 'Grounding, guardrails and prompts designed like architecture - so agents hold up beyond the demo.',
      de: 'Grounding, Guardrails und Prompts mit Architektur-Anspruch – damit Agenten auch nach der Demo bestehen.',
    },
  },
  {
    icon: 'plug',
    title: { en: 'Agentic Interfaces & MCP', de: 'Agentische Interfaces & MCP' },
    body: {
      en: 'From LWC, React and Angular to interfaces agents use - platform data and actions exposed through MCP.',
      de: 'Von LWC, React und Angular bis zu Interfaces für Agenten – Plattformdaten und Aktionen über MCP bereitgestellt.',
    },
  },
];
