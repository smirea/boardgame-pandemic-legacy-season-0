export const CLARIFICATION_AUTHORITIES = [
  "official-errata",
  "designer-ruling",
  "relayed-designer-ruling",
  "verified-print-typo",
  "community-consensus",
  "unresolved-edge-case",
] as const;

export type ClarificationAuthority = (typeof CLARIFICATION_AUTHORITIES)[number];

export const CLARIFICATION_AUTHORITY_SET: ReadonlySet<string> = new Set(CLARIFICATION_AUTHORITIES);

export type ArchiveClarification = {
  authority: ClarificationAuthority;
  attribution: string;
  source: string;
  text: string;
};

export type RulebookClarification = ArchiveClarification & {
  id: string;
  page: number;
  section: string;
  sticker?: string;
  sources: string[];
};

const ALLOWED_ATTRS = new Set(["id", "authority", "attribution", "url"]);
const SLUG_RX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OPEN_LINE_RX = /^<!-- clarification\b(.*)-->$/;
const CLOSE_LINE_RX = /^<!-- \/clarification -->$/;
const BLOCK_RX = /^<!-- clarification\b[^\n]*-->\n[\s\S]*?\n^<!-- \/clarification -->$/gm;

export function stripClarificationBlocks(markdown: string): string {
  return markdown
    .replace(/\r\n/g, "\n")
    .replace(BLOCK_RX, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function parseAttributes(raw: string): { attrs: Record<string, string>; error?: string } {
  const trimmed = raw.trim();
  const attrs: Record<string, string> = {};
  let cursor = 0;
  const rx = /([a-z]+)="([^"]*)"/g;
  let match: RegExpExecArray | null;
  while ((match = rx.exec(trimmed)) !== null) {
    if (trimmed.slice(cursor, match.index).trim() !== "") {
      return { attrs, error: `unexpected token in attributes: ${trimmed}` };
    }
    const key = match[1]!;
    const value = match[2]!;
    if (!ALLOWED_ATTRS.has(key)) {
      return { attrs, error: `unknown attribute "${key}"` };
    }
    if (key in attrs) {
      return { attrs, error: `duplicate attribute "${key}"` };
    }
    attrs[key] = value;
    cursor = match.index + match[0].length;
  }
  if (trimmed.slice(cursor).trim() !== "") {
    return { attrs, error: `trailing attribute text: ${trimmed.slice(cursor).trim()}` };
  }
  return { attrs };
}

function extractBody(rawBlock: string): { meta: string; text: string; error?: string } {
  const lines = rawBlock.split("\n");
  for (const line of lines) {
    if (line.trim() !== "" && !line.startsWith(">")) {
      return { meta: "", text: "", error: `expected blockquote line starting with ">": ${line}` };
    }
  }
  const stripped = lines
    .map((line) => line.replace(/^>\s?/, ""))
    .join("\n")
    .trim();
  const prefix = stripped.match(/^\*\*(?:Clarification|Open Edge Case) — [^*]+\*\*\s*\(/);
  if (!prefix) {
    return { meta: "", text: "", error: `missing "**Clarification — ...** (...): " header` };
  }
  let depth = 1;
  let i = prefix[0].length;
  while (i < stripped.length && depth > 0) {
    if (stripped[i] === "(") depth += 1;
    else if (stripped[i] === ")") depth -= 1;
    i += 1;
  }
  if (depth !== 0) {
    return { meta: "", text: "", error: "unbalanced parentheses in clarification header" };
  }
  const meta = stripped.slice(prefix[0].length, i - 1);
  const rest = stripped.slice(i);
  if (!rest.startsWith(": ")) {
    return { meta: "", text: "", error: `expected ": " after header metadata` };
  }
  const text = rest.slice(2).trim();
  if (!text) {
    return { meta: "", text: "", error: "empty clarification body" };
  }
  return { meta, text };
}

export function parseRulebookClarifications(rulebookMd: string): {
  clarifications: RulebookClarification[];
  errors: string[];
} {
  const normalized = rulebookMd.replace(/\r\n/g, "\n");
  const errors: string[] = [];

  const pagePositions = [...normalized.matchAll(/<!-- page: (\d+) -->/g)].map((m) => ({
    pos: m.index!,
    page: Number(m[1]),
  }));
  const headingPositions = [...normalized.matchAll(/^(#{1,4})\s+(.+)$/gm)].map((m) => ({
    pos: m.index!,
    title: m[2]!.trim(),
  }));
  const stickerRanges = [
    ...normalized.matchAll(/<!-- sticker ([A-Z]+): ([^>]+) -->([\s\S]*?)<!-- \/sticker \1 -->/g),
  ].map((m) => ({
    letter: m[1]!,
    start: m.index!,
    end: m.index! + m[0].length,
  }));
  const stickerLetters = new Set(stickerRanges.map((s) => s.letter));

  const nearestBefore = <T extends { pos: number }>(items: T[], pos: number): T | undefined => {
    let found: T | undefined;
    for (const item of items) {
      if (item.pos <= pos) found = item;
      else break;
    }
    return found;
  };

  const lines = normalized.split("\n");
  const clarifications: RulebookClarification[] = [];
  const seenIds = new Set<string>();

  let offset = 0;
  let open: { lineNo: number; offset: number; rawAttrs: string; bodyLines: string[] } | null = null;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx]!;
    const lineNo = idx + 1;
    const openMatch = line.match(OPEN_LINE_RX);
    const isClose = CLOSE_LINE_RX.test(line);

    if (openMatch) {
      if (open) {
        errors.push(`line ${lineNo}: nested clarification comment opened before line ${open.lineNo} closed`);
      } else {
        open = { lineNo, offset, rawAttrs: openMatch[1]!, bodyLines: [] };
      }
    } else if (isClose) {
      if (!open) {
        errors.push(`line ${lineNo}: closing <!-- /clarification --> without matching open`);
      } else {
        const { attrs, error: attrErr } = parseAttributes(open.rawAttrs);
        if (attrErr) {
          errors.push(`line ${open.lineNo}: ${attrErr}`);
        } else {
          const id = attrs.id ?? "";
          const authority = attrs.authority ?? "";
          const attribution = (attrs.attribution ?? "").trim();
          const url = (attrs.url ?? "").trim();

          if (!SLUG_RX.test(id)) {
            errors.push(`line ${open.lineNo}: invalid clarification id "${id}"`);
          } else if (seenIds.has(id)) {
            errors.push(`line ${open.lineNo}: duplicate clarification id "${id}"`);
          }
          seenIds.add(id);

          if (!CLARIFICATION_AUTHORITY_SET.has(authority)) {
            errors.push(`line ${open.lineNo} (${id}): invalid authority "${authority}"`);
          }
          if (!attribution) {
            errors.push(`line ${open.lineNo} (${id}): empty attribution`);
          }
          if (!url.startsWith("https://")) {
            errors.push(`line ${open.lineNo} (${id}): url must start with https://`);
          }

          const body = extractBody(open.bodyLines.join("\n"));
          if (body.error) {
            errors.push(`line ${open.lineNo} (${id}): ${body.error}`);
          } else {
            const citedUrls = [...body.meta.matchAll(/https:\/\/[^\s)]+/g)].map((u) => u[0]!);
            const sources = [url, ...citedUrls.filter((u) => u !== url)];
            if (url.startsWith("https://") && !citedUrls.includes(url)) {
              errors.push(`line ${open.lineNo} (${id}): url "${url}" not cited in clarification header`);
            }

            const page = nearestBefore(pagePositions, open.offset)?.page ?? 1;
            const section = nearestBefore(headingPositions, open.offset)?.title ?? "";
            let sticker = stickerRanges.find(
              (s) => open!.offset >= s.start && open!.offset <= s.end,
            )?.letter;
            if (!sticker) {
              const idRuleMatch = id.match(/^rule-([a-z]+)-/);
              const candidate = idRuleMatch?.[1]?.toUpperCase();
              if (candidate && stickerLetters.has(candidate)) {
                sticker = candidate;
              }
            }

            if (CLARIFICATION_AUTHORITY_SET.has(authority)) {
              clarifications.push({
                id,
                authority: authority as ClarificationAuthority,
                attribution,
                source: url,
                sources,
                text: body.text,
                page,
                section,
                ...(sticker ? { sticker } : {}),
              });
            }
          }
        }
        open = null;
      }
    } else if (open) {
      open.bodyLines.push(line);
    }

    offset += line.length + 1;
  }

  if (open) {
    errors.push(`line ${open.lineNo}: unclosed <!-- clarification --> comment`);
  }

  // Catch any clarification blockquote left outside a comment wrapper
  const stripped = stripClarificationBlocks(normalized);
  for (const line of stripped.split("\n")) {
    if (/^>\s*\*\*(?:Clarification|Open Edge Case)\b/.test(line)) {
      errors.push(`unwrapped clarification blockquote: ${line.slice(0, 80)}`);
    }
  }

  return { clarifications, errors };
}
