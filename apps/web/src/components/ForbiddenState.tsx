import { ApiError } from '@dental/api-client';
import { StateView } from '@dental/ui';
import { useTranslation } from 'react-i18next';
import { isModuleDisabledError } from '@/shell/license-modules.ts';

export function isForbiddenError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 403;
}

export function ForbiddenState({ error }: { error?: unknown } = {}) {
  const { t } = useTranslation();
  if (isModuleDisabledError(error)) {
    return (
      <StateView
        status="forbidden"
        title={t('license.module_disabled.title')}
        description={t('license.module_disabled.message')}
      />
    );
  }
  return (
    <StateView
      status="forbidden"
      title={t('patientCard.forbidden_title')}
      description={t('patientCard.forbidden_desc')}
    />
  );
}
