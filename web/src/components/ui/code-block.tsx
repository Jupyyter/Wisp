import * as React from "react";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

export type CodeLanguage = "html" | "bash" | "json" | "js" | "http" | "sse" | "env" | "text";

const LABELS: Record<CodeLanguage, string> = {
  html: "HTML",
  bash: "Terminal",
  json: "JSON",
  js: "JavaScript",
  http: "HTTP",
  sse: "Event stream",
  env: ".env",
  text: "Text",
};

type Rule = [RegExp, string];

const STRING = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/y;
const NUMBER = /\b\d+(?:\.\d+)?\b/y;

/** Tiny tokenisers — enough to make snippets readable without shipping a highlighter. */
const RULES: Record<CodeLanguage, Rule[]> = {
  html: [
    [/<!--[\s\S]*?-->/y, "tok-com"],
    [/<\/?[A-Za-z][\w-]*/y, "tok-tag"],
    [/\/?>/y, "tok-tag"],
    [STRING, "tok-str"],
    [/[A-Za-z_:][\w:.-]*(?==)/y, "tok-attr"],
    [/\b(?:async|defer)\b/y, "tok-attr"],
  ],
  bash: [
    [/(?<![^\s])#[^\n]*/y, "tok-com"],
    [STRING, "tok-str"],
    [/(?<![^\s])--?[A-Za-z][\w-]*/y, "tok-attr"],
    [/\$[A-Za-z_]\w*|\$\{[^}]*\}/y, "tok-key"],
    [/(?<=^|\n)[ \t]*(?:curl|node|npm|npx|docker|cd|cp|copy|go|stripe|git)\b/y, "tok-tag"],
  ],
  json: [
    [/"(?:[^"\\\n]|\\.)*"(?=\s*:)/y, "tok-attr"],
    [STRING, "tok-str"],
    [/\b(?:true|false|null)\b/y, "tok-key"],
    [NUMBER, "tok-num"],
  ],
  js: [
    [/\/\/[^\n]*/y, "tok-com"],
    [/`(?:[^`\\]|\\.)*`/y, "tok-str"],
    [STRING, "tok-str"],
    [/\b(?:const|let|var|await|async|function|return|import|from|new|if|else|for|of|export|default)\b/y, "tok-key"],
    [/\b(?:true|false|null|undefined)\b/y, "tok-key"],
    [NUMBER, "tok-num"],
  ],
  http: [
    [/(?<![^\s])#[^\n]*/y, "tok-com"],
    [/(?<=^|\n)(?:GET|POST|PUT|PATCH|DELETE|OPTIONS)\b/y, "tok-key"],
    [/(?<=^|\n)[A-Za-z][\w-]*(?=:\s)/y, "tok-attr"],
    [/"(?:[^"\\\n]|\\.)*"(?=\s*:)/y, "tok-attr"],
    [STRING, "tok-str"],
    [/\b(?:true|false|null)\b/y, "tok-key"],
  ],
  sse: [
    [/(?<![^\s])#[^\n]*/y, "tok-com"],
    [/(?<=^|\n)(?:event|data)(?=:)/y, "tok-tag"],
    [/"(?:[^"\\\n]|\\.)*"(?=\s*:)/y, "tok-attr"],
    [STRING, "tok-str"],
    [/\b(?:true|false|null)\b/y, "tok-key"],
    [NUMBER, "tok-num"],
  ],
  env: [
    [/(?<=^|\n)#[^\n]*/y, "tok-com"],
    [/(?<=^|\n)[A-Z][A-Z0-9_]*(?==)/y, "tok-attr"],
    [/(?<==)[^\n#]+/y, "tok-str"],
  ],
  text: [],
};

export function highlight(code: string, language: CodeLanguage): React.ReactNode[] {
  const rules = RULES[language] ?? [];
  const out: React.ReactNode[] = [];
  let plain = "";
  let i = 0;
  let key = 0;
  const flush = () => {
    if (plain) {
      out.push(plain);
      plain = "";
    }
  };
  outer: while (i < code.length) {
    for (const [re, cls] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (m && m.index === i && m[0].length > 0) {
        flush();
        out.push(
          <span key={key++} className={cls}>
            {m[0]}
          </span>,
        );
        i += m[0].length;
        continue outer;
      }
    }
    plain += code[i++];
  }
  flush();
  return out;
}

/**
 * Code panel: header with a language label and a copy button (never overlaps
 * the code), body that wraps long lines instead of scrolling sideways.
 */
export function CodeBlock({
  code,
  language = "text",
  title,
  className,
  wrap = true,
}: {
  code: string;
  language?: CodeLanguage;
  title?: string;
  className?: string;
  wrap?: boolean;
}) {
  return (
    <figure className={cn("overflow-hidden rounded-xl border border-line bg-code", className)}>
      <figcaption className="flex h-9 items-center justify-between gap-3 border-b border-line bg-surface-2/70 pl-3.5 pr-1">
        <span className="flex min-w-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-fg-3">
          <span className="size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
          <span className="truncate">{title ?? LABELS[language]}</span>
        </span>
        <CopyButton value={code} />
      </figcaption>
      <pre
        className={cn(
          "px-4 py-3.5 font-mono text-[12.5px] leading-6 text-code-fg",
          wrap ? "whitespace-pre-wrap [overflow-wrap:anywhere]" : "overflow-x-auto whitespace-pre",
        )}
      >
        <code>{highlight(code, language)}</code>
      </pre>
    </figure>
  );
}
