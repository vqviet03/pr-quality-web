import Markdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';

const htmlSchema: typeof defaultSchema = {
  ...defaultSchema,
  tagNames: ['a', 'b', 'blockquote', 'br', 'caption', 'code', 'dd', 'del', 'details', 'div', 'dl', 'dt',
    'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'input', 'kbd', 'li', 'ol', 'p', 'pre',
    's', 'span', 'strong', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul'],
  attributes: {
    a: ['href', 'title'],
    code: [['className', /^language-[\w+-]+$/]],
    input: [['type', 'checkbox'], 'checked', 'disabled'],
    ol: ['start'],
    td: ['align', 'colSpan', 'rowSpan'],
    th: ['align', 'colSpan', 'rowSpan', 'scope'],
  },
  required: { input: { type: 'checkbox', disabled: true } },
  strip: ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'template'],
};

const remarkPlugins = [remarkGfm, remarkBreaks];
const rehypePlugins = [rehypeRaw, [rehypeSanitize, htmlSchema] as [typeof rehypeSanitize, typeof htmlSchema]];

export default function AiMarkdown({ text }: { text: string }) {
  return (
    <Markdown
      remarkPlugins={remarkPlugins}
      rehypePlugins={rehypePlugins}
      components={{
        a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
        table: ({ node: _node, ...props }) => <div style={{ overflowX: 'auto' }}><table {...props} /></div>,
      }}
    >
      {text}
    </Markdown>
  );
}
