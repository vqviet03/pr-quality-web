import { Alert, Box, Stack, TextField } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, RowItem, Section, StatusChip } from '@prq/ui';
import { useAction, useApi } from '@prq/api';

/** ACC-02 · /invite/:token */
export function InvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const inv = useApi<any>(`/v1/invitations/${token}`);
  const accept = useAction('post', `/v1/invitations/${token}/accept`, ['me']);
  if (inv.isLoading) return <LoadingState />;
  if (inv.error) return <><PageHeader code="ACC-02" title="Tham gia tổ chức" /><ErrorState error={inv.error} /></>;
  const d = inv.data;
  return (
    <>
      <PageHeader code="ACC-02" title="Tham gia tổ chức" actions={<GlassButton disabled={d.status !== 'valid' || accept.isPending} onClick={() => accept.mutate({}, { onSuccess: () => navigate('/') })}>Chấp nhận lời mời</GlassButton>} />
      <Section>
        <Stack spacing={1.5}>
          <TextField label="Tổ chức" value={d.orgName} InputProps={{ readOnly: true }} />
          <TextField label="Vai trò được cấp" value={d.role} InputProps={{ readOnly: true }} />
          <TextField label="Tài khoản nhận lời mời" value={d.invitee} InputProps={{ readOnly: true }} />
          <RowItem primary="Lời mời hợp lệ" trailing={<StatusChip tone={d.status === 'valid' ? 'success' : 'error'} label={d.status === 'valid' ? 'Hợp lệ' : d.status === 'expired' ? 'Hết hạn' : 'Đã dùng'} />} />
          {accept.error && <ErrorState error={accept.error} />}
          <Box>{d.status !== 'valid' && <Alert severity="warning" sx={{ borderRadius: 1 }}>Lời mời không còn dùng được. Liên hệ quản trị để được mời lại.</Alert>}</Box>
        </Stack>
      </Section>
    </>
  );
}
