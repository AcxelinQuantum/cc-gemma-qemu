"use client";
import { useState, memo, type ReactNode } from "react";
import { copyText } from "./useAttestation";

/* A small, dependency-free Markdown renderer.
   Supports: fenced code blocks (with copy), headings, ordered/unordered lists,
   blockquotes, paragraphs, and inline **bold**, *italic*, `code`, [links](url).
   It builds React nodes (no dangerouslySetInnerHTML) so output is XSS-safe. */

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    copyText(code, () => { setCopied(true); setTimeout(() => setCopied(false), 1400); });
  };
  return (
    <div className="code-block">
      <div className="code-head">
        <span>{lang || "code"}</span>
        <button className="code-copy" onClick={copy} aria-label="Copy code">
          {copied ? "✓ copied" : "⧉ copy"}
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

let keySeq = 0;
function k() { keySeq += 1; return "md" + keySeq; }

/* Inline parser → array of React nodes */
function inline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // order matters: code first so ** inside code isn't parsed
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(\[[^\]]+\]\([^)]+\))/g;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("`")) {
      nodes.push(<code key={k()}>{tok.slice(1, -1)}</code>);
    } else if (tok.startsWith("**")) {
      nodes.push(<strong key={k()}>{tok.slice(2, -2)}</strong>);
    } else if (tok.startsWith("*")) {
      nodes.push(<em key={k()}>{tok.slice(1, -1)}</em>);
    } else {
      const mm = /\[([^\]]+)\]\(([^)]+)\)/.exec(tok);
      if (mm) nodes.push(<a key={k()} href={mm[2]} target="_blank" rel="noopener noreferrer">{mm[1]}</a>);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  const lines = (text || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  const flushList = (items: string[], ordered: boolean) => {
    if (!items.length) return;
    const lis = items.map((it) => <li key={k()}>{inline(it)}</li>);
    blocks.push(ordered ? <ol key={k()}>{lis}</ol> : <ul key={k()}>{lis}</ul>);
  };

  while (i < lines.length) {
    const line = lines[i];

    // fenced code
    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) { buf.push(lines[i]); i++; }
      i++; // closing fence
      blocks.push(<CodeBlock key={k()} code={buf.join("\n")} lang={lang} />);
      continue;
    }

    // heading
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      const lvl = h[1].length;
      const content = inline(h[2]);
      blocks.push(lvl === 1 ? <h1 key={k()}>{content}</h1> : lvl === 2 ? <h2 key={k()}>{content}</h2> : <h3 key={k()}>{content}</h3>);
      i++; continue;
    }

    // blockquote
    if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, "")); i++; }
      blocks.push(<blockquote key={k()}>{inline(buf.join(" "))}</blockquote>);
      continue;
    }

    // unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*]\s+/, "")); i++; }
      flushList(items, false); continue;
    }

    // ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+\.\s+/, "")); i++; }
      flushList(items, true); continue;
    }

    // blank line
    if (line.trim() === "") { i++; continue; }

    // paragraph (gather consecutive non-empty, non-special lines)
    const buf: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !/^(#{1,3})\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) { buf.push(lines[i]); i++; }
    blocks.push(<p key={k()}>{inline(buf.join(" "))}</p>);
  }

  return <div className="md">{blocks}</div>;
});
