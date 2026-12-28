import { memo, useEffect, useState, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import rehypeSanitize from "rehype-sanitize";
import { Check, Copy } from "lucide-react";
import "katex/dist/katex.min.css";

type MarkdownContentProps = { children?: string | null; className?: string };
const remarkPlugins = [remarkGfm, remarkMath];
const rehypePlugins = [rehypeSanitize, rehypeHighlight, rehypeKatex] as Parameters<typeof Markdown>[0]["rehypePlugins"];

function plainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(plainText).join("");
  if (node && typeof node === "object" && "props" in node) return plainText((node.props as { children?: ReactNode }).children);
  return "";
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const timer = window.setTimeout(() => setCopied(false), 2000); return () => window.clearTimeout(timer); }, [copied]);
  const code = Array.isArray(children) ? children.find((child) => child && typeof child === "object" && "props" in child) : children;
  const props = code && typeof code === "object" && "props" in code ? code.props as { className?: string; children?: ReactNode } : {};
  const language = props.className?.match(/(?:^|\s)language-([\w-]+)/)?.[1] || "text";
  const copy = async () => { try { await navigator.clipboard.writeText(plainText(props.children ?? children)); setCopied(true); } catch { setCopied(false); } };
  return <div className="markdown-code-block"><div className="markdown-code-header"><span>{language}</span><button type="button" onClick={copy} aria-label={copied ? "Copied" : "Copy code"}>{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copied ? "Copied" : "Copy"}</button></div><pre>{children}</pre></div>;
}

function MarkdownContent({ children, className = "" }: MarkdownContentProps) {
  return <div className={`markdown-body text-primary ${className}`}><Markdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={{ pre: CodeBlock, a: ({ href, children: linkChildren, ...props }) => { const external = /^https?:\/\//i.test(href || ""); return <a {...props} href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>{linkChildren}</a>; } }}>{children || ""}</Markdown></div>;
}

export default memo(MarkdownContent);
