import { UnstyledButton } from '@mantine/core';
import { IconFile } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useAuthedObjectUrl } from '@/hooks/useAuthedObjectUrl';
import type { PatientImageVM } from '../../clinical.types';
import classes from './ImageCard.module.css';

export function ImageCard({ vm, onPreview }: { vm: PatientImageVM; onPreview: () => void }) {
  const { t } = useTranslation();
  // P11: <img> Bearer yubormaydi — blob orqali (faqat rasm turi uchun).
  const { src } = useAuthedObjectUrl(vm.isImage ? vm.url : null);
  return (
    <UnstyledButton className={classes.root} onClick={onPreview}>
      <span className={classes.thumb}>
        {vm.isImage ? <img src={src ?? undefined} alt={vm.displayTitle} /> : <IconFile size={22} />}
      </span>
      <span className={classes.text}>
        <span className={classes.title}>{vm.displayTitle}</span>
        <span className={classes.note}>
          {t(vm.typeLabelKey)} · {vm.sizeLabel}
        </span>
      </span>
    </UnstyledButton>
  );
}
