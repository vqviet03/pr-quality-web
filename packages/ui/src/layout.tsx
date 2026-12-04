import { Busy } from './busy';
import { Box, Button, type ButtonProps, Card, Collapse, Link, Stack, Tab, Tabs, Typography, useMediaQuery, useTheme } from '@mui/material';
import ArrowForward from '@mui/icons-material/ArrowForward';
import OpenInNew from '@mui/icons-material/OpenInNew';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ExpandLess from '@mui/icons-material/ExpandLess';
import { forwardRef, useState, type ReactNode } from 'react';
import { glass } from './theme';
import { currentLocale, useTranslations } from '@prq/i18n';

/** Title card (Figma "Tiêu đề"): pastel primary surface with heading, subtitle and actions. */
export function PageHeader({ title, subtitle, actions, meta, code }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; meta?: ReactNode; code?: string }) {
  return (
    <Box component="section" data-screen={code} sx={(t) => ({ bgcolor: t.palette.prq.primary, color: t.palette.prq.ink, borderRadius: 1, p: { xs: 1.75, sm: 2.5 }, mb: 2 })}>
      <Typography variant="h1" component="h1" sx={{ overflowWrap: 'anywhere' }}>{title}</Typography>
      {subtitle && <Typography variant="body1" sx={{ mt: 0.75, color: 'text.secondary' }}>{subtitle}</Typography>}
      {meta && <Box sx={{ mt: 1 }}>{meta}</Box>}
      {actions && <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1.5 }}>{actions}</Stack>}
    </Box>
  );
}

/** Content card (Figma "Bộ lọc", "Kết quả", "Biểu mẫu"). */
/** A page section. `busy` shows a small spinner (with its text, if any) next to the title while this section waits for work. */
export function Section({ title, actions, children, dense, id, sx, busy }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; dense?: boolean; id?: string; sx?: object; busy?: ReactNode | boolean }) {
  return (
    <Card component="section" id={id} aria-label={typeof title === 'string' ? title : undefined} sx={{ p: dense ? 1.5 : { xs: 1.75, sm: 2.25 }, mb: 2, ...sx }}>
      {(title || actions || busy) && (
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }}>
          <Stack direction="row" alignItems="center" spacing={1.25} useFlexGap flexWrap="wrap" sx={{ minWidth: 0 }}>
            {title && <Typography variant="h3" component="h2">{title}</Typography>}
            {busy && <Busy variant="caption" label={busy === true ? undefined : busy} testId="section-busy" />}
          </Stack>
          {actions && <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">{actions}</Stack>}
        </Stack>
      )}
      {children}
    </Card>
  );
}

/** List row with text and a trailing chip; stacks the chip under the text on mobile (Figma rows). */
export function RowItem({ primary, secondary, trailing, onClick, href, selected, dataId }: { primary: ReactNode; secondary?: ReactNode; trailing?: ReactNode; onClick?: () => void; href?: string; selected?: boolean; dataId?: string }) {
  const clickable = Boolean(onClick || href);
  return (
    <Box
      component={href ? 'a' : clickable ? 'button' : 'div'}
      href={href}
      onClick={onClick}
      data-id={dataId}
      sx={(t) => ({
        display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-start', sm: 'center' }, gap: 1, width: '100%', textAlign: 'left',
        border: `1px solid ${t.palette.prq.line}`, borderRadius: 1, p: 1.5, mb: 1, bgcolor: selected ? t.palette.prq.primary : 'background.paper', color: 'text.primary',
        textDecoration: 'none', font: 'inherit', cursor: clickable ? 'pointer' : 'default',
        '&:hover': clickable ? { borderColor: t.palette.prq.primaryInk } : undefined,
      })}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>{primary}</Typography>
        {secondary && <Typography variant="body2" color="text.secondary" component="div" sx={{ overflowWrap: 'anywhere' }}>{secondary}</Typography>}
      </Box>
      {trailing && <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ flexShrink: 1, minWidth: 0, maxWidth: { xs: '100%', sm: '45%' }, justifyContent: { sm: 'flex-end' }, '& .MuiChip-root': { maxWidth: '100%' } }}>{trailing}</Stack>}
    </Box>
  );
}

/** Primary action in Liquid Glass style (Figma "MUI / Button · Liquid Glass"). */
export const GlassButton = forwardRef<HTMLButtonElement, ButtonProps & { arrow?: boolean; to?: string }>(function GlassButton({ arrow = true, sx, children, ...rest }, ref) {
  return (
    <Button ref={ref} endIcon={arrow ? <ArrowForward /> : undefined} sx={[(t) => ({ ...glass(t), color: t.palette.prq.primaryInk, px: 2, '&:hover': { backgroundColor: t.palette.prq.primary } }), ...(Array.isArray(sx) ? sx : [sx])]} {...rest}>
      {children}
    </Button>
  );
});

export function ExternalLink({ href, children }: { href?: string | null; children: ReactNode }) {
  const t = useTranslations('ui');
  if (!href) return <Typography component="span" color="text.secondary">{children}</Typography>;
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" underline="hover" sx={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      {children}<OpenInNew sx={{ fontSize: 16 }} aria-label={t('openInNewTab')} />
    </Link>
  );
}

export function KeyValue({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(140px, 220px) minmax(0, 1fr)' }, columnGap: 2, rowGap: { xs: 0.25, sm: 1 }, m: 0 }}>
      {items.map(([k, v], i) => (
        <Box key={i} sx={{ display: 'contents' }}>
          <Typography component="dt" variant="body2" color="text.secondary" sx={{ mt: { xs: i ? 1 : 0, sm: 0 } }}>{k}</Typography>
          <Typography component="dd" variant="body1" sx={{ m: 0, overflowWrap: 'anywhere' }}>{v}</Typography>
        </Box>
      ))}
    </Box>
  );
}

export function useIsMobile() {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.down('sm'));
}

/** Formats an instant in the user's time zone (settings) and UI locale, with an explicit GMT offset. */
export function formatTime(value: string | number | Date | null | undefined, timeZone?: string) {
  if (!value) return '—';
  const d = new Date(value);
  const tz = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const parts = new Intl.DateTimeFormat(currentLocale() === 'vi' ? 'vi-VN' : 'en-GB', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  const offset = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(d).find((p) => p.type === 'timeZoneName')?.value ?? '';
  return `${parts} ${offset}`;
}

export const shortSha = (sha?: string | null) => (sha ? sha.slice(0, 7) : '—');

/** Tabs: a tab bar on desktop; wrapping chips on phones, so every tab and the selected one stay visible without scrolling. */
export function NavTabs({ value, items, onChange, label }: { value: string | false; items: { value: string; label: ReactNode }[]; onChange: (v: string) => void; label: string }) {
  const mobile = useIsMobile();
  if (mobile)
    return (
      <Stack role="tablist" aria-label={label} direction="row" useFlexGap flexWrap="wrap" spacing={0.75} sx={{ mb: 2 }}>
        {items.map((i) => (
          <Box component="button" type="button" key={i.value} role="tab" aria-selected={i.value === value} onClick={() => onChange(i.value)}
            sx={(t) => ({ font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', borderRadius: 999, px: 1.5, py: 0.6, border: '1px solid',
              borderColor: i.value === value ? 'primary.main' : 'divider', bgcolor: i.value === value ? 'primary.main' : 'transparent',
              color: i.value === value ? t.palette.primary.contrastText : 'text.primary', '&:focus-visible': { outline: `2px solid ${t.palette.primary.main}`, outlineOffset: 2 } })}>{i.label}</Box>
        ))}
      </Stack>
    );
  return (
    <Tabs value={value} onChange={(_, v) => onChange(v)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }} aria-label={label}>
      {items.map((i) => <Tab key={i.value} value={i.value} label={i.label} />)}
    </Tabs>
  );
}

/**
 * Filters: the main ones (at most two) always shown; the rest folded under "More filters", opened automatically when one of
 * them is set, so a shared link with filters still shows them.
 */
export function FilterBar({ main, more, activeMore = 0, extra }: { main: ReactNode; more?: ReactNode; activeMore?: number; extra?: ReactNode }) {
  const t = useTranslations('ui.filters');
  const [open, setOpen] = useState(activeMore > 0);
  return (
    <Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr auto' }, gap: 1.25, alignItems: 'center' }}>
        {main}
        {more && (
          <Button size="small" onClick={() => setOpen((v) => !v)} aria-expanded={open} data-testid="more-filters" endIcon={open ? <ExpandLess /> : <ExpandMore />} sx={{ justifySelf: { xs: 'start', md: 'end' } }}>
            {open ? t('less') : activeMore > 0 ? t('moreActive', { count: activeMore }) : t('more')}
          </Button>
        )}
      </Box>
      {more && <Collapse in={open} unmountOnExit><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)' }, gap: 1.25, mt: 1.25 }}>{more}</Box></Collapse>}
      {extra && <Box sx={{ mt: 1 }}>{extra}</Box>}
    </Box>
  );
}
