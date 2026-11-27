import { Box, Checkbox, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { ErrorState, LoadingState, PageHeader, Section } from '@prq/ui';
import { useAction, useApi } from '@prq/api';

const LABEL: Record<string, string> = {
  'org.admin': 'Quản trị tổ chức', 'members.manage': 'Quản lý thành viên', 'roles.manage': 'Sửa vai trò', 'git.servers': 'Máy chủ Git', 'project.connect': 'Kết nối repo',
  'project.settings': 'Cấu hình dự án', 'review.trigger': 'Kích hoạt review', 'fix.approve_scope': 'Duyệt phạm vi sửa', 'fix.approve_publish': 'Duyệt ghi Git', 'runbox.open': 'Mở Runbox',
  'providers.manage': 'Nhà cung cấp AI & hạn mức', 'usage.view': 'Xem chi phí', 'audit.view': 'Xem audit', 'retention.manage': 'Chính sách lưu', 'ops.health': 'Vận hành',
};

/** ADM-02 · /admin/roles — app permissions per role. Repository actions also require the live Git permission. */
export function RolesPage() {
  const q = useApi<any>('/v1/admin/roles');
  const save = useAction<{ role: string; permissions: string[] }>('put', (b) => `/v1/admin/roles/${b.role}`, ['/v1/admin/roles']);
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const { roles, permissions, matrix } = q.data;
  const toggle = (role: string, perm: string) => { const cur: string[] = matrix[role]; save.mutate({ role, permissions: cur.includes(perm) ? cur.filter((x) => x !== perm) : [...cur, perm] }); };
  return (
    <>
      <PageHeader code="ADM-02" title="Vai trò và quyền" subtitle="Quyền thao tác trên repository = quyền Git hiện hành ∩ quyền ứng dụng ∩ phê duyệt ∩ chính sách nhánh." />
      <Section>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" aria-label="Ma trận quyền">
            <TableHead><TableRow><TableCell>Quyền</TableCell>{roles.map((r: string) => <TableCell key={r} align="center">{r}</TableCell>)}</TableRow></TableHead>
            <TableBody>{permissions.map((p: string) => (
              <TableRow key={p}><TableCell><Typography variant="body2">{LABEL[p] ?? p}</Typography><Typography variant="caption" color="text.secondary">{p}</Typography></TableCell>
                {roles.map((r: string) => <TableCell key={r} align="center"><Checkbox size="small" checked={matrix[r].includes(p)} disabled={r === 'owner' || save.isPending} onChange={() => toggle(r, p)} inputProps={{ 'aria-label': `${r} · ${p}` }} /></TableCell>)}</TableRow>
            ))}</TableBody>
          </Table>
        </Box>
        {save.error && <ErrorState error={save.error} />}
      </Section>
    </>
  );
}
