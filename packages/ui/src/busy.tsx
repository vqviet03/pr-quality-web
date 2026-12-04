import { Box, CircularProgress, Typography } from '@mui/material';
import type { ReactNode } from 'react';

/** A small spinner with a short status line, shown in the part of the page that is waiting (not a bar across the top). */
export function Busy({ label, size = 14, variant = 'body2', testId }: { label?: ReactNode; size?: number; variant?: 'body2' | 'caption'; testId?: string }) {
  return (
    <Box component="span" role="status" aria-live="polite" data-testid={testId ?? 'busy'}
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, color: 'text.secondary', minWidth: 0 }}>
      <CircularProgress size={size} thickness={5} color="inherit" aria-hidden="true" sx={{ flexShrink: 0 }} />
      {label && <Typography component="span" variant={variant} color="inherit" sx={{ overflowWrap: 'anywhere' }}>{label}</Typography>}
    </Box>
  );
}
