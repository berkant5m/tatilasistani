/**
 * Strict YAML front matter for the portable .md formats. Front matter is
 * parsed as plain data (YAML core schema, no custom tags, no code engines);
 * the Markdown body is never executed or interpreted as instructions.
 */
import { parse, stringify } from "yaml";

const FENCE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const MAX_DOCUMENT_BYTES = 64 * 1024;

export interface FrontMatterDocument {
  data: unknown;
  body: string;
}

export function parseFrontMatter(source: string): FrontMatterDocument {
  if (source.length > MAX_DOCUMENT_BYTES) throw new Error("Document is too large");
  const match = FENCE.exec(source.replace(/^﻿/, ""));
  if (!match) throw new Error("Missing YAML front matter");
  const data = parse(match[1], { schema: "core", uniqueKeys: true, maxAliasCount: 0 });
  return { data, body: match[2].trim() };
}

export function serializeFrontMatter(data: Record<string, unknown>, body: string): string {
  const yaml = stringify(data, { lineWidth: 0, defaultStringType: "PLAIN", flowCollectionPadding: false }).trimEnd();
  return `---\n${yaml}\n---\n${body.trim()}\n`;
}
