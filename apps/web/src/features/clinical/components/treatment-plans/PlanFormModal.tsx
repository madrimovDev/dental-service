import type { CreateTreatmentPlanInput } from '@dental/api-client';
import {
  ActionIcon,
  Button,
  Card,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/auth-store.ts';
import { fetchServicePrices, useServiceCatalog, useServicePrices } from '../../clinical.api';
import { findActivePrice, isPriceReady, parseToothNumbers } from '../../clinical.mappers';
import { type TreatmentPlanFormValues, treatmentPlanFormSchema } from '../../clinical.schema';
import { PriceLoadError } from '../PriceLoadError';

export function PlanFormModal({
  opened,
  onClose,
  patientId,
  doctorId,
  onCreate,
  pending,
}: {
  opened: boolean;
  onClose: () => void;
  patientId: string;
  doctorId: string;
  // B7 (CLI-439): `onSuccess` callback thread qilingan — muvaffaqiyatli create'дан
  // keyin faqat modal yopilmasdi, `form.reset()` HAM chaqirilishi kerak edi (mirror
  // LabOrdersTab/ConsentTab naqshi). Modal `TreatmentPlansTab`da shartsiz mount
  // qilingan (`opened` faqat ko'rinishni boshqaradi) — `useForm` holati open/close
  // sikllari orasida saqlanib qolardi, natijada qayta ochilganda eski qiymatlar bilan
  // tasodifiy dublikat plan submit xavfi bor edi.
  onCreate: (body: CreateTreatmentPlanInput, callbacks: { onSuccess: () => void }) => void;
  pending: boolean;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const canViewServices = useAuthStore((s) => s.hasPermission('service.view'));
  const servicesQuery = useServiceCatalog(canViewServices);
  const form = useForm<TreatmentPlanFormValues>({
    initialValues: { title: '', notes: '', stages: [] },
    validate: zod4Resolver(treatmentPlanFormSchema),
  });

  const { prices, failed } = useServicePrices(
    form.values.stages.flatMap((s) => s.serviceId || []),
    activeBranchId,
  );
  const priced = form.values.stages.every(
    (s) => !s.serviceId || isPriceReady(prices.get(s.serviceId), s.cost),
  );

  const serviceOptions =
    servicesQuery.data
      ?.filter((s) => s.isActive)
      .map((s) => ({ value: s.id, label: `${s.code} — ${s.nameUz}` })) ?? [];

  // Xizmat tanlanganda: serviceId + serviceName to'ldiriladi, filial narxi (mavjud bo'lsa)
  // cost'ga snapshot qilinadi (Qaror #26). Topilmasa qo'lda kiritiladi.
  const onSelectService = async (i: number, serviceId: string | null) => {
    if (!serviceId) {
      form.setFieldValue(`stages.${i}.serviceId`, undefined);
      return;
    }
    const svc = servicesQuery.data?.find((s) => s.id === serviceId);
    form.setFieldValue(`stages.${i}.serviceId`, serviceId);
    if (svc) form.setFieldValue(`stages.${i}.serviceName`, svc.nameUz);
    form.setFieldValue(`stages.${i}.cost`, 0);
    await loadPrice(i, serviceId);
  };

  const loadPrice = async (i: number, serviceId: string) => {
    if (!activeBranchId) return;
    const detail = await fetchServicePrices(qc, serviceId).catch(() => null);
    const price = detail && findActivePrice(detail.prices, activeBranchId);
    if (form.getValues().stages[i]?.serviceId !== serviceId) return;
    if (price !== null) form.setFieldValue(`stages.${i}.cost`, price);
  };

  const submit = form.onSubmit((values) => {
    onCreate(
      {
        patientId,
        doctorId,
        title: values.title,
        notes: values.notes || undefined,
        stages: values.stages.map((s) => ({
          serviceId: s.serviceId || undefined,
          serviceName: s.serviceName,
          toothNumbers: parseToothNumbers(s.toothNumbersText),
          estimatedVisits: s.estimatedVisits,
          estimatedDurationMinutes: s.estimatedDurationMinutes,
          cost: s.cost,
          notes: s.notes,
        })),
      },
      {
        // B7: create muvaffaqiyatli bo'lsa forma tozalanadi (aks holda modal qayta
        // ochilganda eski qiymatlar qolib, tasodifiy dublikat plan submit qilinishi
        // mumkin edi).
        onSuccess: () => {
          form.reset();
          onClose();
        },
      },
    );
  });

  return (
    <Modal opened={opened} onClose={onClose} title={t('treatment_plan.create')} size="xl">
      <form onSubmit={submit}>
        <Stack gap="md">
          <TextInput
            label={t('treatment_plan.plan_title')}
            required
            {...form.getInputProps('title')}
          />
          <Textarea label={t('treatment_plan.notes')} rows={2} {...form.getInputProps('notes')} />
          <Group justify="space-between">
            <Text fw={600}>{t('treatment_plan.stages')}</Text>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconPlus size={14} />}
              onClick={() =>
                form.insertListItem('stages', {
                  serviceId: undefined,
                  serviceName: '',
                  toothNumbersText: '',
                  estimatedVisits: 1,
                  cost: 0,
                })
              }
            >
              {t('treatment_plan.add_stage')}
            </Button>
          </Group>
          {form.values.stages.length === 0 && (
            <Text c="dimmed">{t('treatment_plan.no_stages')}</Text>
          )}
          {form.values.stages.map((s, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: ephemeral draft list
            <Card withBorder key={`stage-${i}`} padding="sm">
              <Stack gap="xs">
                <Group justify="space-between">
                  <Text fw={600}>#{i + 1}</Text>
                  <ActionIcon
                    color="red"
                    variant="subtle"
                    onClick={() => form.removeListItem('stages', i)}
                    aria-label={t('common.delete')}
                  >
                    <IconTrash size={16} />
                  </ActionIcon>
                </Group>
                <Select
                  label={t('treatment_plan.service_catalog')}
                  placeholder={t('treatment_plan.service_catalog_placeholder')}
                  data={serviceOptions}
                  value={form.values.stages[i]?.serviceId ?? null}
                  onChange={(v) => void onSelectService(i, v)}
                  searchable
                  clearable
                  nothingFoundMessage={t('treatment_plan.no_services')}
                />
                <TextInput
                  label={t('treatment_plan.service_name')}
                  {...form.getInputProps(`stages.${i}.serviceName`)}
                />
                <TextInput
                  label={t('treatment_plan.tooth_numbers')}
                  placeholder="11, 12, 36"
                  description={t('treatment_plan.tooth_numbers_hint')}
                  {...form.getInputProps(`stages.${i}.toothNumbersText`)}
                />
                <Group grow>
                  <NumberInput
                    label={t('treatment_plan.estimated_visits')}
                    min={1}
                    {...form.getInputProps(`stages.${i}.estimatedVisits`)}
                  />
                  <NumberInput
                    label={t('treatment_plan.duration_minutes')}
                    min={0}
                    {...form.getInputProps(`stages.${i}.estimatedDurationMinutes`)}
                  />
                  <NumberInput
                    label={t('treatment_plan.cost')}
                    description={
                      s.serviceId && prices.get(s.serviceId) === null
                        ? t('treatment_plan.price_missing')
                        : undefined
                    }
                    min={0}
                    {...form.getInputProps(`stages.${i}.cost`)}
                  />
                </Group>
              </Stack>
            </Card>
          ))}
          {failed.length > 0 && (
            <PriceLoadError
              onRetry={() =>
                form.values.stages.forEach((s, i) => {
                  if (s.serviceId && failed.includes(s.serviceId)) void loadPrice(i, s.serviceId);
                })
              }
            />
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={pending} disabled={!form.isValid() || !priced}>
              {t('treatment_plan.save')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
