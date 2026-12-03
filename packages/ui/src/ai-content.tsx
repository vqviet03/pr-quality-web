import { Typography, type TypographyProps } from '@mui/material';
import { lazy, Suspense } from 'react';

const AiMarkdown = lazy(() => import('./ai-markdown'));

const styles = {
  minWidth: 0,
  maxWidth: '100%',
  overflowWrap: 'anywhere',
  '& > :first-child': { mt: 0 },
  '& > :last-child': { mb: 0 },
  '& p, & ul, & ol, & blockquote, & pre': { my: 1 },
  '& ul, & ol': { pl: 2.75 },
  '& h1, & h2, & h3, & h4, & h5, & h6': { fontSize: '1.1em', mt: 1.5, mb: 0.5 },
  '& a': { color: 'primary.main', textDecoration: 'underline' },
  '& blockquote': { mx: 0, pl: 1.25, borderLeft: '3px solid', borderColor: 'divider', color: 'text.secondary' },
  '& code, & kbd': { fontFamily: 'monospace', bgcolor: 'action.hover', borderRadius: 0.5, px: 0.4 },
  '& pre': { maxWidth: '100%', overflowX: 'auto', bgcolor: 'action.hover', borderRadius: 1, p: 1, whiteSpace: 'pre' },
  '& pre code': { bgcolor: 'transparent', p: 0, overflowWrap: 'normal' },
  '& table': { borderCollapse: 'collapse', textAlign: 'start' },
  '& th, & td': { border: '1px solid', borderColor: 'divider', px: 0.75, py: 0.5 },
};

/** Older fix proposals sometimes persisted prose followed by the model's response envelope. */
function solutionText(text: string) {
  const envelope = /(?:`{3}json\s*|^[ \t]*)\{\s*"reply"\s*:/gim;
  for (const match of text.matchAll(envelope)) {
    const candidate = text.slice(match.index + match[0].indexOf('{')).split(/\r?\n`{3}[ \t]*(?:\r?\n|$)/, 1)[0];
    try {
      const value = JSON.parse(candidate);
      if (typeof value.reply === 'string' && Object.hasOwn(value, 'proposal')) return value.reply;
    } catch {
      // Old entries may have been truncated in the middle of the proposal.
      if (!/"proposal"\s*:/.test(candidate) || !/"(?:changes|git)"\s*:/.test(candidate)) continue;
      const prose = text.slice(0, match.index).trim();
      if (prose) return prose;
      const reply = candidate.slice(match[0].length - match[0].indexOf('{')).match(/^\s*("(?:[^"\\]|\\.)*")/);
      if (reply) {
        try { return JSON.parse(reply[1]); } catch { /* invalid or incomplete reply */ }
      }
      return '';
    }
  }
  return text;
}

type AiContentProps = Pick<TypographyProps, 'variant' | 'color'> & {
  text?: string | null;
  solution?: boolean;
  sx?: TypographyProps['sx'];
};

export function AiContent({ text, solution, sx, ...typography }: AiContentProps) {
  if (!text) return null;
  return (
    <Typography component="div" {...typography} sx={[styles, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}>
      <Suspense fallback={null}>
        <AiMarkdown text={solution ? solutionText(text) : text} />
      </Suspense>
    </Typography>
  );
}
