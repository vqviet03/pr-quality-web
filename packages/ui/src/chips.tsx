import { Chip, type ChipProps } from '@mui/material';
import CheckCircle from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import Info from '@mui/icons-material/Info';
import WarningAmber from '@mui/icons-material/WarningAmber';
import HelpOutline from '@mui/icons-material/HelpOutline';
import Schedule from '@mui/icons-material/Schedule';
import History from '@mui/icons-material/History';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutline';
import Autorenew from '@mui/icons-material/Autorenew';
import type { ReactElement } from 'react';
import { useTranslations } from '@prq/i18n';

export type Tone = 'success' | 'error' | 'warn' | 'info' | 'neutral';

const toneIcon: Record<Tone, ReactElement> = {
  success: <CheckCircle />, error: <ErrorIcon />, warn: <WarningAmber />, info: <Info />, neutral: <RemoveCircleOutline />,
};

/** Status chip: color + icon + text so the state stays readable without color. */
export function StatusChip({ tone, label, icon, size = 'small', ...rest }: { tone: Tone; label: string; icon?: ReactElement } & Omit<ChipProps, 'color' | 'icon'>) {
  return (
    <Chip
      size={size}
      label={label}
      icon={icon ?? toneIcon[tone]}
      sx={(t) => ({ color: t.palette.tone[tone], bgcolor: t.palette.tone[`${tone}Bg` as const], '& .MuiChip-icon': { color: 'inherit' }, maxWidth: '100%' })}
      {...rest}
    />
  );
}

const severity: Record<string, Tone> = { critical: 'error', high: 'error', medium: 'warn', low: 'info', info: 'neutral' };
export function SeverityChip({ value }: { value: string }) {
  const t = useTranslations('status.severity');
  return <StatusChip tone={severity[value] ?? 'neutral'} label={t.has(value) ? t(value) : value} data-severity={value} />;
}

const criterion: Record<string, { tone: Tone; icon?: ReactElement }> = {
  passed: { tone: 'success' }, failed: { tone: 'error' }, unverified: { tone: 'neutral', icon: <HelpOutline /> },
  needs_clarification: { tone: 'warn', icon: <HelpOutline /> }, stale: { tone: 'neutral', icon: <History /> },
};
export function CriterionChip({ value }: { value: string }) {
  const t = useTranslations('status.criterion');
  const c = criterion[value] ?? { tone: 'neutral' as Tone };
  return <StatusChip tone={c.tone} label={t.has(value) ? t(value) : value} icon={c.icon} data-status={value} />;
}

const verification: Record<string, Tone> = { verified: 'success', confirmed: 'info', plausible: 'neutral', unverified: 'neutral', needs_clarification: 'warn' };
export function VerificationChip({ value }: { value: string }) {
  const t = useTranslations('status.verification');
  // Anything but the known values (e.g. a sentence an AI put there) shows as "not verified", never as raw text.
  const v = t.has(value as any) ? value : value === 'hypothesis' ? 'unverified' : 'unverified';
  return <StatusChip tone={verification[v] ?? 'neutral'} label={t(v as any)} variant="outlined" />;
}

const runStatus: Record<string, { tone: Tone; icon?: ReactElement }> = {
  Queued: { tone: 'neutral', icon: <Schedule /> }, Preparing: { tone: 'info', icon: <Autorenew /> },
  Running: { tone: 'info', icon: <Autorenew /> }, Passed: { tone: 'success' }, Failed: { tone: 'error' }, ReviewFailed: { tone: 'warn' }, SystemError: { tone: 'warn' },
  Proposing: { tone: 'info', icon: <Autorenew /> }, ProposalFailed: { tone: 'error' },
  Error: { tone: 'error' }, Cancelled: { tone: 'neutral' }, Interrupted: { tone: 'warn' },
  Reading: { tone: 'info', icon: <Autorenew /> }, Reviewing: { tone: 'info', icon: <Autorenew /> },
  WaitingCi: { tone: 'info', icon: <Schedule /> }, Verifying: { tone: 'info', icon: <Autorenew /> },
  WaitingInput: { tone: 'warn', icon: <Schedule /> }, WaitingDecision: { tone: 'warn', icon: <Schedule /> }, WaitingQuota: { tone: 'warn', icon: <Schedule /> }, Publishing: { tone: 'info', icon: <Autorenew /> },
  Completed: { tone: 'success' }, Stale: { tone: 'neutral', icon: <History /> },
  Starting: { tone: 'info', icon: <Autorenew /> }, Ready: { tone: 'success' }, Restarting: { tone: 'info', icon: <Autorenew /> }, Ended: { tone: 'neutral' },
  passed: { tone: 'success' }, failed: { tone: 'error' }, error: { tone: 'error' }, running: { tone: 'info', icon: <Autorenew /> },
  queued: { tone: 'info' }, skipped: { tone: 'neutral' },
  proposed: { tone: 'info' }, done: { tone: 'success' }, observed: { tone: 'success' },
  Proposed: { tone: 'neutral' }, ScopeApproved: { tone: 'info' }, Drafted: { tone: 'info' }, Verified: { tone: 'success' }, VerifyFailed: { tone: 'error' }, ReadyToPublish: { tone: 'info' }, Published: { tone: 'success' }, NeedsRecheck: { tone: 'warn' },
};
export function RunStatusChip({ value }: { value: string }) {
  const t = useTranslations('status.run');
  const r = runStatus[value] ?? { tone: 'neutral' as Tone };
  return <StatusChip tone={r.tone} label={t.has(value) ? t(value) : value} icon={r.icon} data-status={value} />;
}

/**
 * A review or scan run. "Failed" there means the run itself did not finish (an app or AI error), not that the code failed:
 * it gets its own label so it is never read as a verdict on the pull request.
 */
export function reviewStatus(status: string, stale?: boolean) {
  return stale && status !== 'Stale' ? 'Stale' : status === 'Failed' ? 'ReviewFailed' : status;
}

/** Pull request state on Git: open, closed or merged. */
export function PrStateChip({ value }: { value: string }) {
  const t = useTranslations('status.pr');
  const color = value === 'merged' ? '#8250df' : value === 'closed' ? '#cf222e' : '#1a7f37';
  return <Chip size="small" data-pr-state={value} label={t.has(value as any) ? t(value as any) : value} sx={{ bgcolor: color, color: '#fff', fontWeight: 600 }} />;
}
