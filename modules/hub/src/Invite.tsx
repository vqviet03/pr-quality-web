import { Alert, Box, Stack, TextField } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorState, GlassButton, LoadingState, PageHeader, RowItem, Section, StatusChip } from '@prq/ui';
import { useAction, useApi } from '@prq/api';
import { useTranslations } from '@prq/i18n';

/** ACC-02 · /invite/:token */
export function InvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const t = useTranslations('hub.invite');
  const inv = useApi<any>(`/v1/invitations/${token}`);
  const accept = useAction('post', `/v1/invitations/${token}/accept`, ['me']);
  if (inv.isLoading) return <LoadingState />;
  if (inv.error) return <><PageHeader code="ACC-02" title={t('title')} /><ErrorState error={inv.error} /></>;
  const d = inv.data;
  return (
    <>
      <PageHeader code="ACC-02" title={t('title')} actions={<GlassButton disabled={d.status !== 'valid' || accept.isPending} onClick={() => accept.mutate({}, { onSuccess: () => navigate('/') })}>{t('accept')}</GlassButton>} />
      <Section>
        <Stack spacing={1.5}>
          <TextField label={t('org')} value={d.orgName} InputProps={{ readOnly: true }} />
          <TextField label={t('role')} value={d.role} InputProps={{ readOnly: true }} />
          <TextField label={t('invitee')} value={d.invitee} InputProps={{ readOnly: true }} />
          <RowItem primary={t('valid')} trailing={<StatusChip tone={d.status === 'valid' ? 'success' : 'error'} label={d.status === 'valid' ? t('statusValid') : d.status === 'expired' ? t('statusExpired') : t('statusUsed')} />} />
          {accept.error && <ErrorState error={accept.error} />}
          <Box>{d.status !== 'valid' && <Alert severity="warning" sx={{ borderRadius: 1 }}>{t('unusable')}</Alert>}</Box>
        </Stack>
      </Section>
    </>
  );
}
