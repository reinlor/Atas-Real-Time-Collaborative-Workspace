import { memo } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import "highlight.js/styles/github-dark.css";
import "katex/dist/katex.min.css";

type MarkdownContentProps = {
  children?: string | null;
  className?: string;
};

const remarkPlugins = [remarkGfm, remarkMath];
const sanitizeOptions = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    div: [...(defaultSchema.attributes?.div || []), ["className", "math", "math-display"]],
    span: [...(defaultSchema.attributes?.span || []), ["className", "math", "math-inline", "katex", "katex-mathml", "katex-html"]],
  },
};
const rehypePlugins = [rehypeHighlight, [rehypeSanitize, sanitizeOptions], rehypeKatex] as Parameters<typeof Markdown>[0]["rehypePlugins"];

function MarkdownContent({ children, className = "" }: MarkdownContentProps) {
  return (
    <div className={`markdown-content text-primary ${className}`}>
      <Markdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins}>
        {children || ""}
      </Markdown>
    </div>
  );
}

export default memo(MarkdownContent);


