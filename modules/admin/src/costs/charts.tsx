import { Box, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography, useTheme } from '@mui/material';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from '@prq/i18n';

/** Validated categorical palette (fixed order, light and dark steps of the same hues). Slot 9 is the neutral "other". */
const SERIES = {
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
};
const OTHER = { light: '#9aa7b6', dark: '#6b7c90' };

/** Providers keep the same color everywhere (color follows the entity, not its rank). */
const FIXED: Record<string, number> = { anthropic: 0, gcp: 1, vercel: 2, neon: 3, github: 4, app: 6 };

export function useSeriesColors(keys: string[], fixed = false) {
  const theme = useTheme();
  const mode = theme.palette.mode;
  return useMemo(() => {
    const map: Record<string, string> = {};
    let next = 0;
    const used = new Set<number>();
    if (fixed) keys.forEach((k) => { if (FIXED[k] !== undefined) { map[k] = SERIES[mode][FIXED[k]]; used.add(FIXED[k]); } });
    keys.forEach((k) => {
      if (map[k]) return;
      if (k === 'other') { map[k] = OTHER[mode]; return; }
      while (used.has(next) && next < 8) next++;
      map[k] = next < 8 ? SERIES[mode][next] : OTHER[mode];
      used.add(next);
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the joined keys so a new array with the same keys keeps the memo
  }, [keys.join('|'), mode, fixed]);
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export interface Series { key: string; label: string; values: number[] }

/**
 * Stacked bars over time with a legend, hover tooltip (per bucket, every series) and a table view for screen readers
 * and exact numbers. Values are drawn bottom-up in series order; a 2px surface gap separates segments.
 */
export function StackedBars({ buckets, series, format, bucketLabel, height = 240, fixedColors = false, title, empty }: {
  buckets: string[]; series: Series[]; format: (v: number) => string; bucketLabel: (b: string) => string; height?: number; fixedColors?: boolean; title: string; empty?: ReactNode;
}) {
  const theme = useTheme();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const colors = useSeriesColors(series.map((s) => s.key), fixedColors);
  const totals = buckets.map((_, i) => series.reduce((a, s) => a + Math.max(0, s.values[i] ?? 0), 0));
  const max = niceMax(Math.max(0, ...totals));
  const left = 56, bottom = 24, top = 8;
  const plotW = Math.max(10, width - left - 8);
  const plotH = height - bottom - top;
  const step = plotW / Math.max(1, buckets.length);
  const barW = Math.max(2, Math.min(36, step * 0.7));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const labelEvery = Math.ceil(buckets.length / Math.max(1, Math.floor(plotW / 64)));
  const ink = theme.palette.text.secondary;
  const line = theme.palette.divider;
  const surface = theme.palette.background.paper;
  if (series.length === 0 || totals.every((t) => t === 0)) return <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>{empty}</Box>;
  return (
    <Box ref={ref} sx={{ position: 'relative' }}>
      <Legend items={series.map((s) => ({ key: s.key, label: s.label, color: colors[s.key] }))} onToggleTable={() => setShowTable((v) => !v)} showTable={showTable} />
      {showTable ? (
        <DataTable title={title} head={['', ...series.map((s) => s.label), '∑']} rows={buckets.map((b, i) => [bucketLabel(b), ...series.map((s) => format(s.values[i] ?? 0)), format(totals[i])])} />
      ) : (
        <svg width={width} height={height} role="img" aria-label={title} onMouseLeave={() => setHover(null)} style={{ display: 'block', touchAction: 'pan-y' }}>
          {ticks.map((t) => {
            const y = top + plotH - (t / max) * plotH;
            return (
              <g key={t}>
                <line x1={left} x2={width - 8} y1={y} y2={y} stroke={line} strokeWidth={1} strokeDasharray={t === 0 ? undefined : '2 4'} />
                <text x={left - 6} y={y + 4} textAnchor="end" fontSize={11} fill={ink}>{format(t)}</text>
              </g>
            );
          })}
          {buckets.map((b, i) => {
            const x = left + i * step + (step - barW) / 2;
            let y = top + plotH;
            const segs = series.map((s) => {
              const v = Math.max(0, s.values[i] ?? 0);
              const h = (v / max) * plotH;
              y -= h;
              return { key: s.key, y, h };
            }).filter((s) => s.h > 0);
            return (
              <g key={b}>
                {hover === i && <rect x={left + i * step} y={top} width={step} height={plotH} fill={theme.palette.action.hover} />}
                {segs.map((s, k) => (
                  <rect key={s.key} x={x} y={s.y} width={barW} height={Math.max(0, s.h - (k < segs.length - 1 ? 2 : 0))} rx={k === segs.length - 1 ? Math.min(4, barW / 2) : 0}
                    fill={colors[s.key]} stroke={surface} strokeWidth={0} />
                ))}
                {(i % labelEvery === 0) && <text x={left + i * step + step / 2} y={height - 6} textAnchor="middle" fontSize={11} fill={ink}>{bucketLabel(b)}</text>}
                <rect x={left + i * step} y={top} width={step} height={plotH + bottom} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
      )}
      {!showTable && hover !== null && (
        <Box role="status" sx={{
          position: 'absolute', top: 36, left: Math.min(Math.max(0, left + hover * step + step / 2 - 110), width - 230), width: 220, p: 1.25, borderRadius: 2,
          bgcolor: 'background.paper', border: 1, borderColor: 'divider', boxShadow: 3, pointerEvents: 'none', zIndex: 2,
        }}>
          <Typography variant="caption" sx={{ fontWeight: 700 }}>{bucketLabel(buckets[hover])} · {format(totals[hover])}</Typography>
          {series.filter((s) => (s.values[hover] ?? 0) !== 0).map((s) => (
            <Stack key={s.key} direction="row" spacing={1} alignItems="center">
              <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: colors[s.key], flexShrink: 0 }} />
              <Typography variant="caption" sx={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.label}</Typography>
              <Typography variant="caption">{format(s.values[hover] ?? 0)}</Typography>
            </Stack>
          ))}
        </Box>
      )}
    </Box>
  );
}

function Legend({ items, onToggleTable, showTable }: { items: { key: string; label: string; color: string }[]; onToggleTable: () => void; showTable: boolean }) {
  const t = useTranslations('admin.costs.chart');
  return (
    <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap" alignItems="center" sx={{ mb: 1 }}>
      {items.map((i) => (
        <Stack key={i.key} direction="row" spacing={0.75} alignItems="center">
          <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: i.color }} />
          <Typography variant="caption">{i.label}</Typography>
        </Stack>
      ))}
      <Box sx={{ flex: 1 }} />
      <Typography component="button" type="button" variant="caption" onClick={onToggleTable}
        sx={{ border: 0, background: 'none', color: 'primary.main', cursor: 'pointer', textDecoration: 'underline', p: 0 }}>
        {showTable ? t('showChart') : t('showTable')}
      </Typography>
    </Stack>
  );
}

export function DataTable({ title, head, rows }: { title: string; head: ReactNode[]; rows: ReactNode[][] }) {
  return (
    <Box sx={{ overflowX: 'auto', maxHeight: 360 }}>
      <Table size="small" stickyHeader aria-label={title}>
        <TableHead><TableRow>{head.map((h, i) => <TableCell key={i} align={i === 0 ? 'left' : 'right'}>{h}</TableCell>)}</TableRow></TableHead>
        <TableBody>{rows.map((r, i) => <TableRow key={i}>{r.map((c, k) => <TableCell key={k} align={k === 0 ? 'left' : 'right'}>{c}</TableCell>)}</TableRow>)}</TableBody>
      </Table>
    </Box>
  );
}

/** Horizontal share bars for a top-N list: one hue, length = value, numbers in text ink. */
export function ShareBars({ items, format }: { items: { key: string; label: ReactNode; value: number; note?: ReactNode }[]; format: (v: number) => string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (items.length === 0) return null;
  return (
    <Stack spacing={1}>
      {items.map((i) => (
        <Box key={i.key}>
          <Stack direction="row" spacing={1} alignItems="baseline">
            <Typography variant="body2" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.label}</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{format(i.value)}</Typography>
          </Stack>
          {i.note && <Typography variant="caption" color="text.secondary">{i.note}</Typography>}
          <Box sx={(t) => ({ height: 6, borderRadius: 3, bgcolor: t.palette.action.hover, mt: 0.5 })}>
            <Box sx={(t) => ({ height: 6, borderRadius: 3, width: `${max > 0 ? Math.max(1, (i.value / max) * 100) : 0}%`, bgcolor: t.palette.mode === 'light' ? SERIES.light[0] : SERIES.dark[0] })} />
          </Box>
        </Box>
      ))}
    </Stack>
  );
}

/** A budget meter: filled share of the budget, with a marker at the forecast. Status tone only at or above the alert. */
export function BudgetMeter({ spent, budget, forecast, alertPct = 80 }: { spent: number; budget: number; forecast?: number; alertPct?: number }) {
  const theme = useTheme();
  const pct = budget > 0 ? (spent / budget) * 100 : 0;
  const tone = pct >= 100 ? theme.palette.tone.error : pct >= alertPct ? theme.palette.tone.warn : theme.palette.mode === 'light' ? SERIES.light[0] : SERIES.dark[0];
  const fPct = forecast !== undefined && budget > 0 ? Math.min(100, (forecast / budget) * 100) : null;
  return (
    <Box sx={{ position: 'relative', height: 8, borderRadius: 4, bgcolor: 'action.hover', mt: 0.75 }} role="meter" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <Box sx={{ height: 8, borderRadius: 4, width: `${Math.min(100, pct)}%`, bgcolor: tone }} />
      {fPct !== null && <Box sx={{ position: 'absolute', top: -3, left: `calc(${fPct}% - 1px)`, width: 2, height: 14, bgcolor: 'text.secondary' }} />}
    </Box>
  );
}
