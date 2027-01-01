import type { PatientImage } from '@dental/api-client';
import { Image, SimpleGrid, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useAuthedObjectUrl } from '@/hooks/useAuthedObjectUrl';
import { usePatientImages } from '../../clinical.api';
import type { VisitNoteVM } from '../../clinical.types';

/** P11: bog'langan rasm — Bearer'li blob URL (oddiy `<img src=url>` 401 berardi). */
function LinkedImageThumb({ img }: { img: PatientImage }) {
  const { src } = useAuthedObjectUrl(img.url);
  return (
    <a href={src ?? undefined} target="_blank" rel="noreferrer">
      <Image
        src={src ?? undefined}
        alt={img.title ?? img.originalFilename}
        h={72}
        fit="cover"
        radius="sm"
      />
    </a>
  );
}

export function VisitNoteDetails({
  patientId,
  noteId,
  vm,
}: {
  patientId: string;
  noteId: string;
  vm: VisitNoteVM;
}) {
  const { t } = useTranslation();
  const linkedImages = usePatientImages(patientId, noteId);
  const images = linkedImages.data ?? [];
  const texts = [
    { label: t('visit_note.subjective'), body: vm.subjective },
    { label: t('visit_note.objective'), body: vm.objective },
    { label: t('visit_note.plan'), body: vm.plan },
    { label: t('visit_note.free_notes'), body: vm.freeNotes },
  ].filter((x) => x.body);

  return (
    <Stack gap="sm" pb="md">
      {texts.map((x) => (
        <div key={x.label}>
          <Text size="sm" c="var(--text-3)">
            {x.label}
          </Text>
          <Text style={{ whiteSpace: 'pre-wrap' }}>{x.body}</Text>
        </div>
      ))}
      {texts.length === 0 && <Text c="var(--text-3)">{t('odontogram.visit_no_text')}</Text>}
      {images.length > 0 && (
        <div>
          <Text size="sm" c="var(--text-3)">
            {t('visit_note.linked_images')}
          </Text>
          <SimpleGrid cols={{ base: 2, sm: 4 }} mt={4} spacing="xs">
            {images.map((img) => (
              <LinkedImageThumb key={img.id} img={img} />
            ))}
          </SimpleGrid>
        </div>
      )}
    </Stack>
  );
}
