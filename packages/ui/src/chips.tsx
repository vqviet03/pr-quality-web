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

const severity: Record<string, { tone: Tone; label: string }> = {
  critical: { tone: 'error', label: 'Nghiêm trọng' }, high: { tone: 'error', label: 'Mức cao' }, medium: { tone: 'warn', label: 'Trung bình' },
  low: { tone: 'info', label: 'Thấp' }, info: { tone: 'neutral', label: 'Thông tin' },
};
export const severityLabel = (s: string) => severity[s]?.label ?? s;
export function SeverityChip({ value }: { value: string }) {
  const s = severity[value] ?? { tone: 'neutral' as Tone, label: value };
  return <StatusChip tone={s.tone} label={s.label} data-severity={value} />;
}

const criterion: Record<string, { tone: Tone; label: string; icon?: ReactElement }> = {
  passed: { tone: 'success', label: 'Đạt' }, failed: { tone: 'error', label: 'Không đạt' }, unverified: { tone: 'neutral', label: 'Chưa kiểm chứng', icon: <HelpOutline /> },
  needs_clarification: { tone: 'warn', label: 'Cần làm rõ', icon: <HelpOutline /> }, stale: { tone: 'neutral', label: 'Lỗi thời', icon: <History /> },
};
export function CriterionChip({ value }: { value: string }) {
  const c = criterion[value] ?? { tone: 'neutral' as Tone, label: value };
  return <StatusChip tone={c.tone} label={c.label} icon={c.icon} data-status={value} />;
}

const verification: Record<string, { tone: Tone; label: string }> = {
  verified: { tone: 'success', label: 'Đã kiểm chứng' }, unverified: { tone: 'neutral', label: 'Chưa kiểm chứng' }, needs_clarification: { tone: 'warn', label: 'Cần làm rõ' },
};
export function VerificationChip({ value }: { value: string }) {
  const v = verification[value] ?? { tone: 'neutral' as Tone, label: value };
  return <StatusChip tone={v.tone} label={v.label} variant="outlined" />;
}

const runStatus: Record<string, { tone: Tone; label: string; icon?: ReactElement }> = {
  Queued: { tone: 'neutral', label: 'Đang chờ', icon: <Schedule /> }, Preparing: { tone: 'info', label: 'Chuẩn bị', icon: <Autorenew /> },
  Running: { tone: 'info', label: 'Đang chạy', icon: <Autorenew /> }, Passed: { tone: 'success', label: 'Đạt' }, Failed: { tone: 'error', label: 'Không đạt' },
  Error: { tone: 'error', label: 'Lỗi' }, Cancelled: { tone: 'neutral', label: 'Đã hủy' }, Interrupted: { tone: 'warn', label: 'Gián đoạn' },
  Reading: { tone: 'info', label: 'Đọc yêu cầu', icon: <Autorenew /> }, Reviewing: { tone: 'info', label: 'Đang review', icon: <Autorenew /> },
  WaitingCi: { tone: 'info', label: 'Chờ CI', icon: <Schedule /> }, Verifying: { tone: 'info', label: 'Đang kiểm chứng', icon: <Autorenew /> },
  WaitingQuota: { tone: 'warn', label: 'Chờ hạn mức AI', icon: <Schedule /> }, Publishing: { tone: 'info', label: 'Đang đăng', icon: <Autorenew /> },
  Completed: { tone: 'success', label: 'Hoàn tất' }, Stale: { tone: 'neutral', label: 'Lỗi thời', icon: <History /> },
  Starting: { tone: 'info', label: 'Đang khởi động', icon: <Autorenew /> }, Ready: { tone: 'success', label: 'Sẵn sàng' }, Restarting: { tone: 'info', label: 'Khởi động lại', icon: <Autorenew /> }, Ended: { tone: 'neutral', label: 'Đã kết thúc' },
  passed: { tone: 'success', label: 'Đạt' }, failed: { tone: 'error', label: 'Không đạt' }, error: { tone: 'error', label: 'Lỗi' }, running: { tone: 'info', label: 'Đang chạy', icon: <Autorenew /> },
  queued: { tone: 'info', label: 'Đã xếp hàng' }, skipped: { tone: 'neutral', label: 'Bỏ qua' },
  proposed: { tone: 'info', label: 'Đề xuất' }, done: { tone: 'success', label: 'Xong' }, observed: { tone: 'success', label: 'Quan sát từ mã' },
  Proposed: { tone: 'neutral', label: 'Đề xuất' }, ScopeApproved: { tone: 'info', label: 'Đã duyệt phạm vi' }, Drafted: { tone: 'info', label: 'Có bản nháp' }, Verified: { tone: 'success', label: 'Đã kiểm thử' }, VerifyFailed: { tone: 'error', label: 'Kiểm thử không đạt' }, ReadyToPublish: { tone: 'info', label: 'Chờ ghi Git' }, Published: { tone: 'success', label: 'Đã ghi Git' }, NeedsRecheck: { tone: 'warn', label: 'Cần kiểm tra lại' },
};
export function RunStatusChip({ value }: { value: string }) {
  const r = runStatus[value] ?? { tone: 'neutral' as Tone, label: value };
  return <StatusChip tone={r.tone} label={r.label} icon={r.icon} data-status={value} />;
}
