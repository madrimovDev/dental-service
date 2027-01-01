import { ModalSheet } from '@dental/ui';
import { Button, Group, Select, Stack, Tabs, Text } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/auth-store.ts';
import {
  useCheckInCandidates,
  useCreateTicket,
  usePatientsAll,
  useQueuePatientNames,
  useServices,
} from '../queue.api';

export function CheckInDialog({
  opened,
  onClose,
  branchId,
  mode,
}: {
  opened: boolean;
  onClose: () => void;
  branchId: string;
  mode?: 'walk_in';
}) {
  const { t } = useTranslation();
  const { hasPermission } = useAuthStore();
  // Dialog doim mount qilinadi — ruxsatsiz rolda (queue.create / service.view yo'q) 403 so'rovlari ketmasin.
  const candidates = useCheckInCandidates(branchId, hasPermission('queue.create'));
  // FX-92: "Bemor" ustuni — faqat ko'rinayotgan yozilishlarning noyob id'lari bo'yicha
  // `getPatient` (eng yangi 100 bemor ro'yxatiga bog'liq emas).
  const patientNames = useQueuePatientNames((candidates.data ?? []).map((a) => a.patientId));
  const services = useServices({ enabled: hasPermission('service.view') });
  const createTicket = useCreateTicket();
  const [tab, setTab] = useState<string | null>(mode ?? 'from_appointment');

  const [walkInPatient, setWalkInPatient] = useState<string | null>(null);
  const [walkInService, setWalkInService] = useState<string | null>(null);
  // CLI-454: walk-in bemor Select avval pageSize:100 bilan qidiruvsiz cheklangan edi —
  // 100 tadan ortiq bemorli tenant'da kerakli bemor ko'rinmasdi. Endi qidiruv matni
  // debounced holda serverga uzatiladi (backend `ilike` filtri); "yozuvdan" tab'idagi
  // nom lookup'iga ta'sir qilmaydi (yuqoridagi `patients`, alohida chaqiruv).
  const [walkInPatientSearch, setWalkInPatientSearch] = useState('');
  const [debouncedWalkInPatientSearch] = useDebouncedValue(walkInPatientSearch, 300);
  const walkInPatients = usePatientsAll(debouncedWalkInPatientSearch);

  function hhmm(iso: string) {
    return new Date(iso).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
  }

  const handleClose = () => {
    setWalkInPatient(null);
    setWalkInService(null);
    setWalkInPatientSearch('');
    setTab(mode ?? 'from_appointment');
    onClose();
  };

  const checkIn = (appointmentId: string, patientId: string, serviceId?: string) => {
    createTicket.mutate(
      { branchId, appointmentId, patientId, serviceId },
      { onSuccess: handleClose },
    );
  };

  const walkIn = () => {
    if (!walkInPatient) return;
    createTicket.mutate(
      {
        branchId,
        patientId: walkInPatient,
        serviceId: walkInService ?? undefined,
      },
      { onSuccess: handleClose },
    );
  };

  const patientName = (id: string) => patientNames.get(id) ?? '—';

  return (
    <ModalSheet
      opened={opened}
      onClose={handleClose}
      title={mode ? t('queue.walk_in_title') : t('queue.new_ticket')}
      closeLabel={t('common.close')}
      actions={
        tab === 'walk_in' && (
          <>
            <Button variant="default" onClick={handleClose}>
              {t('common.cancel')}
            </Button>
            <Button onClick={walkIn} disabled={!walkInPatient} loading={createTicket.isPending}>
              {t('queue.add')}
            </Button>
          </>
        )
      }
    >
      <Tabs value={tab} onChange={setTab}>
        {!mode && (
          <Tabs.List mb="md">
            <Tabs.Tab value="from_appointment">{t('queue.from_appointment')}</Tabs.Tab>
            <Tabs.Tab value="walk_in">{t('queue.walk_in')}</Tabs.Tab>
          </Tabs.List>
        )}

        <Tabs.Panel value="from_appointment">
          <Stack gap="sm">
            {(candidates.data ?? []).length === 0 && (
              <Text c="dimmed" size="sm">
                {t('queue.no_candidates')}
              </Text>
            )}
            {(candidates.data ?? []).map((a) => (
              <Group key={a.id} justify="space-between">
                <Stack gap={0}>
                  <Text size="sm">{patientName(a.patientId)}</Text>
                  <Text size="xs" c="dimmed">
                    {hhmm(a.startTime)}
                  </Text>
                </Stack>
                <Button
                  size="xs"
                  onClick={() => checkIn(a.id, a.patientId, a.serviceIds?.[0])}
                  loading={createTicket.isPending}
                >
                  {t('queue.check_in')}
                </Button>
              </Group>
            ))}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="walk_in">
          <Stack gap="md">
            <Select
              label={t('queue.patient')}
              data={
                walkInPatients.data?.data.map((p) => ({ value: p.id, label: p.fullName })) ?? []
              }
              searchable
              clearable
              value={walkInPatient}
              onChange={setWalkInPatient}
              searchValue={walkInPatientSearch}
              onSearchChange={setWalkInPatientSearch}
            />
            <Select
              label={t('queue.service')}
              data={
                services.data
                  ?.filter((s) => s.isActive)
                  .map((s) => ({ value: s.id, label: s.nameUz })) ?? []
              }
              searchable
              clearable
              value={walkInService}
              onChange={setWalkInService}
            />
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </ModalSheet>
  );
}
