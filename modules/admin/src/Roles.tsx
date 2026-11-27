import { Box, Checkbox, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { ErrorState, LoadingState, PageHeader, Section } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useAction, useApi } from '@prq/api';


/** ADM-02 · /admin/roles — app permissions per role. Repository actions also require the live Git permission. */
export function RolesPage() {
  const t = useTranslations('admin.roles');
  const q = useApi<any>('/v1/admin/roles');
  const label = (p: string) => { const k = `perm.${p.replace(/\./g, '_')}` as any; return t.has(k) ? t(k) : p; };
  const save = useAction<{ role: string; permissions: string[] }>('put', (b) => `/v1/admin/roles/${b.role}`, ['/v1/admin/roles']);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const { roles, permissions, matrix } = q.data;
  const toggle = (role: string, perm: string) => { const cur: string[] = matrix[role]; save.mutate({ role, permissions: cur.includes(perm) ? cur.filter((x) => x !== perm) : [...cur, perm] }); };
  return (
    <>
      <PageHeader code="ADM-02" title={t('title')} subtitle={t('subtitle')} />
      <Section>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" aria-label={t('matrix')}>
            <TableHead><TableRow><TableCell>{t('permission')}</TableCell>{roles.map((r: string) => <TableCell key={r} align="center">{r}</TableCell>)}</TableRow></TableHead>
            <TableBody>{permissions.map((p: string) => (
              <TableRow key={p}><TableCell><Typography variant="body2">{label(p)}</Typography><Typography variant="caption" color="text.secondary">{p}</Typography></TableCell>
                {roles.map((r: string) => <TableCell key={r} align="center"><Checkbox size="small" checked={matrix[r].includes(p)} disabled={r === 'owner' || save.isPending} onChange={() => toggle(r, p)} inputProps={{ 'aria-label': `${r} · ${p}` }} /></TableCell>)}</TableRow>
            ))}</TableBody>
          </Table>
        </Box>
        {save.error && <ErrorState error={save.error} />}
      </Section>
    </>
  );
}
