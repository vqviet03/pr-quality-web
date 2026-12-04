import { Alert } from '@mui/material';
import { ErrorState, LoadingState, PageHeader, Section, SkillList, type Skill } from '@prq/ui';
import { useTranslations } from '@prq/i18n';
import { useApi } from '@prq/api';

type Can = { create: boolean; edit: boolean; delete: boolean; attach: boolean; restore: boolean; mandatory: boolean };

/** ADM-12 · /admin/skills — the organization's skills: criteria, behaviour, persona and knowledge the agents follow. */
export function SkillsPage() {
  const t = useTranslations('admin.skills');
  const q = useApi<{ skills: Skill[]; kinds: string[]; roles: string[]; can: Can }>('/v1/admin/skills');
  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const d = q.data!;
  return (
    <>
      <PageHeader code="ADM-12" title={t('title')} subtitle={t('subtitle')} />
      <Alert severity="info" sx={{ mb: 2, borderRadius: 1 }}>{t('note')}</Alert>
      <Section title={t('listTitle')}>
        <SkillList base="/v1/admin/skills" skills={d.skills} kinds={d.kinds} roles={d.roles} can={d.can} refetch={q.refetch} mandatoryToggle />
      </Section>
    </>
  );
}
