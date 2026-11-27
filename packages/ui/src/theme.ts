import { alpha, createTheme, type Theme } from '@mui/material/styles';

/** Design tokens from Figma "00 · Product foundations" (palette/*, shape/borderRadius, typography/body). */
export const tokens = {
  light: { bg: '#edf5ff', paper: '#ffffff', primary: '#c6e8ff', primaryInk: '#174b76', ink: '#172d47', muted: '#506985', line: '#d4e3f2', glass: 'rgba(245,252,255,0.855)' },
  dark: { bg: '#101b2c', paper: '#192a40', primary: '#294b6c', primaryInk: '#c9e9ff', ink: '#edf5ff', muted: '#adc3db', line: '#38516a', glass: 'rgba(48,76,102,0.851)' },
  radius: 14,
  status: {
    light: { success: '#1b6e3a', successBg: '#dff5e6', error: '#a3262a', errorBg: '#fde3e2', warn: '#7a4d00', warnBg: '#fff0cc', info: '#174b76', infoBg: '#dcefff', neutral: '#3f5670', neutralBg: '#e8eef5' },
    dark: { success: '#9be3b4', successBg: '#173d27', error: '#ffb4ae', errorBg: '#4a1d1f', warn: '#ffd88a', warnBg: '#45330c', info: '#c9e9ff', infoBg: '#1e3a57', neutral: '#c4d3e3', neutralBg: '#2a3c52' },
  },
} as const;

export type Mode = 'light' | 'dark';

declare module '@mui/material/styles' {
  interface Palette { prq: { bg: string; paper: string; primary: string; primaryInk: string; ink: string; muted: string; line: string; glass: string }; tone: Record<'success' | 'successBg' | 'error' | 'errorBg' | 'warn' | 'warnBg' | 'info' | 'infoBg' | 'neutral' | 'neutralBg', string> }
  interface PaletteOptions { prq?: Palette['prq']; tone?: Palette['tone'] }
}

export function createAppTheme(mode: Mode): Theme {
  const t = tokens[mode];
  const base = createTheme({
    palette: {
      mode,
      prq: t,
      tone: tokens.status[mode],
      primary: { main: t.primaryInk, light: t.primary, contrastText: mode === 'light' ? '#ffffff' : '#0b1626' },
      secondary: { main: t.muted },
      background: { default: t.bg, paper: t.paper },
      text: { primary: t.ink, secondary: t.muted },
      divider: t.line,
      success: { main: tokens.status[mode].success },
      error: { main: tokens.status[mode].error },
      warning: { main: tokens.status[mode].warn },
      info: { main: tokens.status[mode].info },
    },
    shape: { borderRadius: tokens.radius },
    typography: {
      fontFamily: 'Roboto, system-ui, -apple-system, "Segoe UI", sans-serif',
      fontSize: 14,
      h1: { fontSize: 28, fontWeight: 700, lineHeight: 1.25 },
      h2: { fontSize: 20, fontWeight: 700, lineHeight: 1.3 },
      h3: { fontSize: 16, fontWeight: 700, lineHeight: 1.35 },
      subtitle1: { fontSize: 14, fontWeight: 600 },
      body1: { fontSize: 14 },
      body2: { fontSize: 13 },
      caption: { fontSize: 12 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
  });
  const mobile = base.breakpoints.down('sm');
  return createTheme(base, {
    typography: {
      h1: { [mobile]: { fontSize: 20 } },
      h2: { [mobile]: { fontSize: 16 } },
      h3: { [mobile]: { fontSize: 14 } },
      body1: { [mobile]: { fontSize: 12 } },
      body2: { [mobile]: { fontSize: 12 } },
      subtitle1: { [mobile]: { fontSize: 12 } },
      caption: { [mobile]: { fontSize: 11 } },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: { backgroundColor: t.bg, color: t.ink, fontSize: 14, [mobile]: { fontSize: 12 } },
          '*:focus-visible': { outline: `2px solid ${t.primaryInk}`, outlineOffset: 2 },
          a: { color: t.primaryInk },
          code: { fontFamily: '"Roboto Mono", ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.92em' },
        },
      },
      MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' }, outlined: { borderColor: t.line } } },
      MuiCard: { defaultProps: { variant: 'outlined' }, styleOverrides: { root: { borderColor: t.line } } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { borderRadius: 12, minHeight: 40, [mobile]: { minHeight: 44 } } },
      },
      MuiChip: { styleOverrides: { root: { borderRadius: 10, fontWeight: 600 } } },
      MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, minHeight: 40, borderRadius: 12 } } },
      MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 12, backgroundColor: t.paper }, notchedOutline: { borderColor: t.line } } },
      MuiTooltip: { defaultProps: { arrow: true } },
      MuiListItemButton: { styleOverrides: { root: { borderRadius: 12 } } },
      MuiTableCell: { styleOverrides: { root: { borderColor: t.line } } },
      MuiDrawer: { styleOverrides: { paper: { borderColor: t.line } } },
    },
  });
}

/** Liquid Glass: used only on navigation, overlays and primary actions; keeps text contrast on the solid ink color. */
export const glass = (theme: Theme) => ({
  backgroundColor: theme.palette.prq.glass,
  backdropFilter: 'blur(16px) saturate(160%)',
  WebkitBackdropFilter: 'blur(16px) saturate(160%)',
  border: `1px solid ${alpha(theme.palette.prq.primaryInk, theme.palette.mode === 'light' ? 0.12 : 0.28)}`,
  boxShadow: `inset 0 1px 0 ${alpha('#ffffff', theme.palette.mode === 'light' ? 0.7 : 0.08)}, 0 6px 18px ${alpha('#0b2a4a', 0.08)}`,
});
