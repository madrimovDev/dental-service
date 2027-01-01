import { AlertBanner } from '@dental/ui';
import { useTranslation } from 'react-i18next';

export function PriceLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <AlertBanner tier={2} action={{ label: t('states.retry'), onClick: onRetry }}>
      {t('treatment_plan.price_load_failed')}
    </AlertBanner>
  );
}
