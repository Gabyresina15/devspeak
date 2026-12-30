import type { ReactNode } from "react";
import Link from "next/link";

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let part = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0] ?? "";
    const key = `${keyPrefix}-${part}`;
    part += 1;

    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
          {token.slice(1, -1)}
        </code>
      );
    } else {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      const label = linkMatch?.[1] ?? token;
      const href = linkMatch?.[2] ?? "#";
      const external = href.startsWith("http://") || href.startsWith("https://");
      if (external) {
        nodes.push(
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(
          <Link
            key={key}
            href={href}
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            {label}
          </Link>
        );
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function isTableSeparator(line: string): boolean {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

export function renderLegalMarkdown(markdown: string): ReactNode {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let block = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    if (line.startsWith("# ")) {
      blocks.push(
        <h1 key={`b-${block}`} className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {renderInline(line.slice(2), `h1-${block}`)}
        </h1>
      );
      block += 1;
      i += 1;
      continue;
    }

    if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={`b-${block}`} className="pt-4 text-lg font-semibold tracking-tight">
          {renderInline(line.slice(3), `h2-${block}`)}
        </h2>
      );
      block += 1;
      i += 1;
      continue;
    }

    if (line.trim().startsWith("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1] ?? "")) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("|")) {
        rows.push(splitTableRow(lines[i] ?? ""));
        i += 1;
      }
      blocks.push(
        <div key={`b-${block}`} className="overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border">
                {headers.map((header, idx) => (
                  <th key={`h-${idx}`} className="px-2 py-2 font-semibold">
                    {renderInline(header, `th-${block}-${idx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIdx) => (
                <tr key={`r-${rowIdx}`} className="border-b border-border/60 align-top">
                  {row.map((cell, cellIdx) => (
                    <td key={`c-${cellIdx}`} className="px-2 py-2 text-muted-foreground">
                      {renderInline(cell, `td-${block}-${rowIdx}-${cellIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      block += 1;
      continue;
    }

    if (line.trim().startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("- ")) {
        items.push((lines[i] ?? "").trim().slice(2));
        i += 1;
      }
      blocks.push(
        <ul key={`b-${block}`} className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
          {items.map((item, idx) => (
            <li key={`li-${idx}`}>{renderInline(item, `li-${block}-${idx}`)}</li>
          ))}
        </ul>
      );
      block += 1;
      continue;
    }

    if (line.trim().startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        quoteLines.push((lines[i] ?? "").replace(/^\s*>\s?/, ""));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`b-${block}`}
          className="border-l-2 border-primary/40 pl-3 text-sm italic leading-relaxed text-muted-foreground"
        >
          {quoteLines.map((quote, idx) => (
            <p key={`q-${idx}`} className={idx > 0 ? "mt-2" : undefined}>
              {renderInline(quote, `q-${block}-${idx}`)}
            </p>
          ))}
        </blockquote>
      );
      block += 1;
      continue;
    }

    const paragraph: string[] = [line];
    i += 1;
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() !== "" &&
      !(lines[i] ?? "").startsWith("#") &&
      !(lines[i] ?? "").trim().startsWith("- ") &&
      !(lines[i] ?? "").trim().startsWith("|") &&
      !(lines[i] ?? "").trim().startsWith(">")
    ) {
      paragraph.push(lines[i] ?? "");
      i += 1;
    }
    blocks.push(
      <p key={`b-${block}`} className="text-sm leading-relaxed text-muted-foreground">
        {renderInline(paragraph.join(" "), `p-${block}`)}
      </p>
    );
    block += 1;
  }

  return <div className="space-y-4">{blocks}</div>;
}
