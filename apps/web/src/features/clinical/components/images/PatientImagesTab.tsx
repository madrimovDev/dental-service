import { StateView } from '@dental/ui';
import { ActionIcon, Button, Group, Modal, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconDownload, IconPhotoPlus, IconTrash } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionCard, SectionTable } from '@/components/SectionTable';
import { formatVisitDay } from '@/features/patients/patients.mappers';
import { downloadAuthedFile } from '@/hooks/useAuthedObjectUrl';
import { useAuthStore } from '@/stores/auth-store.ts';
import { useDeletePatientImage, usePatientImages } from '../../clinical.api';
import { toPatientImageVM } from '../../clinical.mappers';
import type { PatientImageVM } from '../../clinical.types';
import { ImageCard } from './ImageCard';
import { ImagePreviewModal } from './ImagePreviewModal';
import { ImageUploadModal } from './ImageUploadModal';

type Props = { patientId: string };

export function PatientImagesTab({ patientId }: Props) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useAuthStore();
  const [uploadOpened, { open: openUpload, close: closeUpload }] = useDisclosure(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const canUpload = hasPermission('patient_image.upload');
  const canView = hasPermission('patient_image.view');

  const listQuery = usePatientImages(patientId);
  const deleteMut = useDeletePatientImage(patientId);

  const vms: PatientImageVM[] = useMemo(
    () => (listQuery.data ?? []).map(toPatientImageVM),
    [listQuery.data],
  );

  if (!canView) return <Text c="dimmed">{t('patients.no_medical_permission')}</Text>;

  const previewImage = vms.find((v) => v.id === previewId) ?? null;

  const download = (vm: PatientImageVM) =>
    downloadAuthedFile(vm.url, vm.originalFilename).catch(() =>
      notifications.show({ color: 'red', message: t('common.error') }),
    );

  return (
    <SectionCard
      title={t('patientCard.section.images')}
      actions={
        canUpload && (
          <Button h={44} leftSection={<IconPhotoPlus size={16} />} onClick={openUpload}>
            {t('image.add')}
          </Button>
        )
      }
    >
      {listQuery.isError ? (
        <StateView
          status="error"
          title={t('states.error_title')}
          retryLabel={t('states.retry')}
          onRetry={() => listQuery.refetch()}
        />
      ) : listQuery.isLoading ? (
        <StateView status="loading" skeleton="table" />
      ) : vms.length === 0 ? (
        <StateView status="empty" title={t('patientCard.empty')} />
      ) : (
        <SectionTable
          columns={[
            { label: t('common.date'), width: '130px' },
            { label: t('image.photo'), width: 'minmax(0, 1fr)' },
            { label: t('image.tooth'), width: '110px' },
            { label: '', width: '96px', end: true },
          ]}
          rows={vms.map((vm) => ({
            key: vm.id,
            cells: [
              formatVisitDay(vm.takenDate ?? vm.createdAt, i18n.language, t),
              <ImageCard key="image" vm={vm} onPreview={() => setPreviewId(vm.id)} />,
              vm.toothNumbers.join(', ') || '—',
              <Group key="actions" gap={4} justify="flex-end" wrap="nowrap">
                <ActionIcon
                  size={44}
                  variant="subtle"
                  aria-label={t('image.download')}
                  onClick={() => download(vm)}
                >
                  <IconDownload size={18} />
                </ActionIcon>
                {canUpload && (
                  <ActionIcon
                    size={44}
                    variant="subtle"
                    color="red"
                    aria-label={t('common.delete')}
                    onClick={() => setDeleteId(vm.id)}
                  >
                    <IconTrash size={18} />
                  </ActionIcon>
                )}
              </Group>,
            ],
          }))}
        />
      )}

      <ImagePreviewModal image={previewImage} onClose={() => setPreviewId(null)} />
      <ImageUploadModal opened={uploadOpened} onClose={closeUpload} patientId={patientId} />

      {/* Delete tasdiqlash — Mantine modal (native dialog o'rniga) */}
      <Modal
        opened={!!deleteId}
        onClose={() => setDeleteId(null)}
        title={t('image.confirm_delete')}
        size="sm"
      >
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={() => setDeleteId(null)}>
            {t('common.cancel')}
          </Button>
          <Button
            color="red"
            loading={deleteMut.isPending}
            onClick={() => {
              if (deleteId) deleteMut.mutate(deleteId, { onSuccess: () => setDeleteId(null) });
            }}
          >
            {t('common.delete')}
          </Button>
        </Group>
      </Modal>
    </SectionCard>
  );
}
