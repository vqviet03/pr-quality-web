import type { ReactNode } from 'react';
import { AiContent } from './ai-content';
import { Box, Link, Stack, Typography } from '@mui/material';
import { useTranslations } from '@prq/i18n';
import { Section, KeyValue } from './layout';
import { StatusChip } from './chips';

export interface SecurityPoint { path: string; line: number; note?: string | null }
export interface SecurityDetail {
  categoryId?: string | null; cwe?: string | null; source?: SecurityPoint | null; sink?: SecurityPoint | null; trace: SecurityPoint[];
  attack?: string | null; preconditions?: string | null; fix?: string | null; confidence: string; refutation?: string | null; ruleId?: string | null;
}
export interface SecurityReport {
  scope: string; boundaries: string[]; coverage: { category: string; status: string; note?: string | null }[]; rules: string[];
  rejected: { title: string; path?: string | null; line?: number | null; reason: string }[]; filesInScope: number; filesScanned: number; filesRead: string[]; notCovered: string[];
}
export interface ChecklistItem { id: string; name: string; cwe: string }

const cweUrl = (cwe: string) => `https://cwe.mitre.org/data/definitions/${cwe.replace(/^CWE-/, '').trim()}.html`;

function Point({ p, fileUrl }: { p: SecurityPoint; fileUrl?: (path: string, line: number) => string | undefined }) {
  const href = fileUrl?.(p.path, p.line);
  const label = `${p.path}:${p.line}`;
  return (
    <Box sx={{ overflowWrap: 'anywhere' }}>
      {href ? <Link href={href} target="_blank" rel="noopener noreferrer" sx={{ fontFamily: 'monospace' }}>{label}</Link> : <Box component="code">{label}</Box>}
      {p.note ? <AiContent variant="body2" color="text.secondary" text={p.note} /> : null}
    </Box>
  );
}

/** A security finding: weakness (CWE), the path from where the data enters to where it does harm, the attack, the fix and how sure we are. */
export function SecurityPanel({ detail, fileUrl }: { detail: SecurityDetail; fileUrl?: (path: string, line: number) => string | undefined }) {
  const t = useTranslations('ui.security');
  const refutation = detail.refutation?.split(':')[0];
  return (
    <Section title={t('title')} actions={<Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
      <StatusChip tone={detail.confidence === 'high' ? 'error' : detail.confidence === 'pattern' ? 'neutral' : 'warn'} label={t(`confidence.${['high', 'medium', 'low', 'pattern'].includes(detail.confidence) ? detail.confidence : 'medium'}`)} />
      {refutation && <StatusChip tone={refutation === 'confirmed' ? 'error' : 'warn'} label={t(`refutation.${refutation === 'confirmed' ? 'confirmed' : 'plausible'}`)} />}
    </Stack>}>
      <KeyValue items={[
        [t('cwe'), detail.cwe ? <Stack key="c" direction="row" spacing={1} useFlexGap flexWrap="wrap">{detail.cwe.split(',').map((c) => <Link key={c} href={cweUrl(c)} target="_blank" rel="noopener noreferrer">{c.trim()}</Link>)}</Stack> : '—'],
        ...(detail.ruleId ? [[t('rule'), <code key="r">{detail.ruleId}</code>] as [string, any]] : []),
        [t('source'), detail.source ? <Point key="s" p={detail.source} fileUrl={fileUrl} /> : '—'],
        [t('sink'), detail.sink ? <Point key="k" p={detail.sink} fileUrl={fileUrl} /> : '—'],
        [t('attack'), detail.attack ? <AiContent text={detail.attack} /> : '—'],
        [t('preconditions'), detail.preconditions ? <AiContent text={detail.preconditions} /> : '—'],
        [t('fix'), detail.fix ? <AiContent text={detail.fix} /> : '—'],
        ...(detail.refutation ? [[t('check'), <AiContent text={detail.refutation.replace(/^\w+:\s*/, '')} />] as [string, ReactNode]] : []),
      ]} />
      {detail.trace.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{t('trace')}</Typography>
          <Box component="ol" sx={{ m: 0, pl: 3 }} data-testid="security-trace">
            {detail.trace.map((p, i) => <li key={i}><Point p={p} fileUrl={fileUrl} /></li>)}
          </Box>
        </Box>
      )}
    </Section>
  );
}

/** What a security pass covered: each checklist category's status, boundaries, rules, rejected findings, files in and out of reach. */
export function SecurityCoverage({ report, checklist }: { report: SecurityReport | null | undefined; checklist?: ChecklistItem[] }) {
  const t = useTranslations('ui.security');
  if (!report) return <Section title={t('coverageTitle')}><Typography color="text.secondary">{t('notRun')}</Typography></Section>;
  const name = (id: string) => checklist?.find((c) => c.id === id);
  const counts = { checked: 0, not_applicable: 0, not_checked: 0 } as Record<string, number>;
  report.coverage.forEach((c) => { counts[c.status] = (counts[c.status] ?? 0) + 1; });
  return (
    <Section title={t('coverageTitle')} actions={<Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
      <StatusChip tone="success" label={t('countChecked', { n: counts.checked })} />
      <StatusChip tone="neutral" label={t('countNa', { n: counts.not_applicable })} />
      {counts.not_checked > 0 && <StatusChip tone="warn" label={t('countNotChecked', { n: counts.not_checked })} />}
    </Stack>}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('scope', { scope: report.scope, scanned: report.filesScanned, inScope: report.filesInScope, read: report.filesRead.length, rules: report.rules.length })}</Typography>
      <Box component="ul" sx={{ m: 0, pl: 0, listStyle: 'none' }} data-testid="security-coverage">
        {report.coverage.map((c) => {
          const item = name(c.category);
          return (
            <Box component="li" key={c.category} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', py: 0.5, borderBottom: 1, borderColor: 'divider', flexWrap: 'wrap' }}>
              <StatusChip tone={c.status === 'checked' ? 'success' : c.status === 'not_checked' ? 'warn' : 'neutral'} label={t(`status.${c.status}`)} />
              <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{item?.name ?? c.category}{item ? <Typography component="span" variant="caption" color="text.secondary"> · {item.cwe}</Typography> : null}</Typography>
                {c.note && <AiContent variant="caption" color="text.secondary" text={c.note} />}
              </Box>
            </Box>
          );
        })}
      </Box>
      {report.notCovered.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          <Typography variant="subtitle2">{t('notCovered')}</Typography>
          <Box component="ul" sx={{ m: 0, pl: 3 }}>{report.notCovered.map((n) => <li key={n}><Typography variant="body2">{name(n)?.name ?? n}</Typography></li>)}</Box>
        </Box>
      )}
      {report.boundaries.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          <Typography variant="subtitle2">{t('boundaries')}</Typography>
          <Box component="ul" sx={{ m: 0, pl: 3 }}>{report.boundaries.map((b) => <li key={b}><AiContent variant="body2" text={b} /></li>)}</Box>
        </Box>
      )}
      {report.rejected.length > 0 && (
        <Box sx={{ mt: 1.5 }} data-testid="security-rejected">
          <Typography variant="subtitle2">{t('rejected', { n: report.rejected.length })}</Typography>
          <Box component="ul" sx={{ m: 0, pl: 3 }}>{report.rejected.map((r, i) => <li key={i}><Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{r.title}{r.path ? ` (${r.path}${r.line ? `:${r.line}` : ''})` : ''}</Typography><AiContent variant="body2" text={r.reason} /></li>)}</Box>
        </Box>
      )}
    </Section>
  );
}
