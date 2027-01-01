import type { AllergyEntry, MedicalRecordHistoryEntry } from '@dental/api-client';
import { Button, Input, Select, StateView } from '@dental/ui';
import { Accordion, Alert, Group, SimpleGrid, Stack, Text, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/auth-store.ts';
import { applyQuestionnaire, QUESTIONNAIRE_KEYS } from '../../medical-questionnaire';
import {
  useMedicalRecord,
  useMedicalRecordHistory,
  useUpdateMedicalRecord,
} from '../../patients.api';
import { medicalRecordFormSchema } from '../../patients.schema';
import classes from './MedicalTab.module.css';

function fmtValue(v: unknown): string {
  if (v == null) return '—';
  if (Array.isArray(v)) return v.length ? v.map((x) => fmtValue(x)).join(', ') : '—';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function MedicalHistorySection({ patientId }: { patientId: string }) {
  const { t, i18n } = useTranslation();
  const historyQuery = useMedicalRecordHistory(patientId);
  const entries: MedicalRecordHistoryEntry[] = historyQuery.data ?? [];

  if (entries.length === 0) return null;

  return (
    <section>
      <h3 className={classes.title}>{t('medical.history_title')}</h3>
      <Accordion variant="default">
        {entries.map((e) => (
          <Accordion.Item key={e.id} value={e.id}>
            <Accordion.Control>
              <Group justify="space-between" wrap="nowrap">
                <Text size="sm">
                  {new Date(e.changedAt).toLocaleString(i18n.language === 'ru' ? 'ru-RU' : 'uz-UZ')}
                </Text>
                <Text size="sm" c="dimmed">
                  {e.changedBy?.fullName ?? '—'} · {e.changes.length} {t('medical.history_fields')}
                </Text>
              </Group>
            </Accordion.Control>
            <Accordion.Panel>
              <Stack gap={4}>
                {e.changes.map((ch) => (
                  <Text key={ch.field} size="sm">
                    <b>{String(t(`medical.${ch.field}`, { defaultValue: ch.field }))}:</b>{' '}
                    {fmtValue(ch.before)} → {fmtValue(ch.after)}
                  </Text>
                ))}
              </Stack>
            </Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion>
    </section>
  );
}

function QuestionnaireDraftCard({
  answers,
  at,
  canEdit,
  onAdopt,
}: {
  answers: Record<string, string>;
  at: string | null;
  canEdit: boolean;
  onAdopt: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [adopted, setAdopted] = useState(false);
  const rows = QUESTIONNAIRE_KEYS.filter((k) => (answers[k] ?? '').trim() !== '');
  if (rows.length === 0) return null;
  return (
    <section className={classes.draft} data-testid="questionnaire-draft">
      <Stack gap="xs">
        <h3 className={classes.title}>{t('medical.questionnaire_title')}</h3>
        <Text size="sm" c="dimmed">
          {t('medical.questionnaire_hint')}
          {at
            ? ` ${t('medical.questionnaire_submitted')} ${new Date(at).toLocaleString(
                i18n.language === 'ru' ? 'ru-RU' : 'uz-UZ',
              )}`
            : ''}
        </Text>
        {rows.map((k) => (
          <Text key={k} size="sm">
            <b>{t(`medical.questionnaire_q.${k}`)}:</b> {answers[k]}
          </Text>
        ))}
        {canEdit && (
          <Group>
            <Button
              size="sm"
              variant="default"
              onClick={() => {
                onAdopt();
                setAdopted(true);
              }}
            >
              {t('medical.questionnaire_adopt')}
            </Button>
            {adopted && (
              <Text size="sm" c="dimmed">
                {t('medical.questionnaire_adopted')}
              </Text>
            )}
          </Group>
        )}
      </Stack>
    </section>
  );
}

export function MedicalTab({
  patientId,
  onSaved,
  onDirtyChange,
}: {
  patientId: string;
  onSaved: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { t } = useTranslation();
  const { hasPermission } = useAuthStore();
  const canView = hasPermission('medical_record.view');
  const canEdit = hasPermission('medical_record.edit');
  const [allergies, setAllergies] = useState<AllergyEntry[]>([]);
  const [savedAllergies, setSavedAllergies] = useState<AllergyEntry[]>([]);

  const medicalQuery = useMedicalRecord(canView ? patientId : '');
  const updateMut = useUpdateMedicalRecord(patientId);

  const form = useForm({
    initialValues: {
      anamnez: '',
      chronicConditionsText: '',
      currentMedicationsText: '',
      bloodType: '',
      pregnancyStatus: 'not_applicable' as 'not_applicable' | 'pregnant' | 'planning' | 'lactating',
    },
    validate: zod4Resolver(medicalRecordFormSchema),
  });

  const dirty = form.isDirty() || JSON.stringify(allergies) !== JSON.stringify(savedAllergies);

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: form.setValues stable
  useEffect(() => {
    if (medicalQuery.data && !dirty) {
      const m = medicalQuery.data;
      form.setValues({
        anamnez: m.anamnez ?? '',
        chronicConditionsText: (m.chronicConditions ?? []).join(', '),
        currentMedicationsText: (m.currentMedications ?? []).join(', '),
        bloodType: m.bloodType ?? '',
        pregnancyStatus: m.pregnancyStatus ?? 'not_applicable',
      });
      form.resetDirty();
      setAllergies(m.allergies ?? []);
      setSavedAllergies(m.allergies ?? []);
    }
  }, [medicalQuery.data, dirty]);

  if (!canView) {
    return <Alert color="yellow">{t('patients.no_medical_permission')}</Alert>;
  }
  // CLI-467: avval faqat `!medicalQuery.data` tekshirilardi — xato holatida ham
  // cheksiz "loading" matni chiqardi (isLoading/isError ajratilmagan edi).
  if (medicalQuery.isLoading) {
    return <StateView status="loading" skeleton="detail" />;
  }
  if (medicalQuery.isError) {
    return (
      <StateView
        status="error"
        title={t('states.error_title')}
        retryLabel={t('states.retry')}
        onRetry={() => medicalQuery.refetch()}
      />
    );
  }
  if (!medicalQuery.data) {
    return null;
  }

  const updateAllergy = (index: number, patch: Partial<AllergyEntry>) =>
    setAllergies((prev) => prev.map((a, idx) => (idx === index ? { ...a, ...patch } : a)));

  const submit = form.onSubmit((values) =>
    updateMut.mutate(
      {
        anamnez: values.anamnez || undefined,
        chronicConditions: values.chronicConditionsText
          ? values.chronicConditionsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        currentMedications: values.currentMedicationsText
          ? values.currentMedicationsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        allergies,
        bloodType: values.bloodType || undefined,
        pregnancyStatus: values.pregnancyStatus,
      },
      { onSuccess: onSaved },
    ),
  );

  const questionnaire = medicalQuery.data.questionnaireAnswers;
  const adoptQuestionnaire = () => {
    if (!questionnaire) return;
    const next = applyQuestionnaire(
      questionnaire,
      {
        anamnez: form.values.anamnez,
        chronicConditionsText: form.values.chronicConditionsText,
        currentMedicationsText: form.values.currentMedicationsText,
        allergies,
      },
      {
        pregnancy: t('medical.questionnaire_q.pregnancy'),
        anesthesia: t('medical.questionnaire_q.anesthesia'),
      },
    );
    form.setValues({
      anamnez: next.anamnez,
      chronicConditionsText: next.chronicConditionsText,
      currentMedicationsText: next.currentMedicationsText,
    });
    setAllergies(next.allergies);
  };

  return (
    <Stack gap="md">
      {questionnaire && (
        <QuestionnaireDraftCard
          answers={questionnaire}
          at={medicalQuery.data.questionnaireAt ?? null}
          canEdit={canEdit}
          onAdopt={adoptQuestionnaire}
        />
      )}
      <form onSubmit={submit}>
        <Stack gap="md">
          <Textarea
            label={t('medical.chronic_conditions')}
            description={t('medical.comma_separated')}
            rows={2}
            disabled={!canEdit}
            {...form.getInputProps('chronicConditionsText')}
          />
          <section className={classes.allergies} aria-label={t('medical.allergies')}>
            <div className={classes.head}>
              <h3 className={classes.title}>{t('medical.allergies')}</h3>
              {canEdit && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setAllergies([
                      ...allergies,
                      { type: 'anesthetic', substance: '', severity: 'mild' },
                    ])
                  }
                >
                  {t('medical.add_allergy')}
                </Button>
              )}
            </div>
            {allergies.length === 0 && <p className={classes.empty}>{t('medical.no_allergies')}</p>}
            {allergies.map((a, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: ephemeral list state
              <div key={`allergy-${i}`} className={classes.allergy}>
                <Input
                  label={t('medical.allergy_substance')}
                  placeholder={t('medical.allergy_substance')}
                  value={a.substance}
                  disabled={!canEdit}
                  onChange={(v) => updateAllergy(i, { substance: v })}
                />
                <Select
                  label={t('medical.allergy_severity')}
                  value={a.severity}
                  disabled={!canEdit}
                  onChange={(v) =>
                    v && updateAllergy(i, { severity: v as AllergyEntry['severity'] })
                  }
                  data={[
                    { value: 'mild', label: t('medical.severity.mild') },
                    { value: 'moderate', label: t('medical.severity.moderate') },
                    { value: 'severe', label: t('medical.severity.severe') },
                  ]}
                />
                <Select
                  label={t('medical.allergy_type')}
                  value={a.type}
                  disabled={!canEdit}
                  onChange={(v) => v && updateAllergy(i, { type: v as AllergyEntry['type'] })}
                  data={[
                    { value: 'anesthetic', label: t('medical.allergy_type_opt.anesthetic') },
                    { value: 'medication', label: t('medical.allergy_type_opt.medication') },
                    { value: 'material', label: t('medical.allergy_type_opt.material') },
                    { value: 'food', label: t('medical.allergy_type_opt.food') },
                    { value: 'other', label: t('medical.allergy_type_opt.other') },
                  ]}
                />
                {canEdit && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setAllergies(allergies.filter((_, idx) => idx !== i))}
                  >
                    {t('common.delete')}
                  </Button>
                )}
              </div>
            ))}
          </section>

          <Textarea
            label={t('medical.current_medications')}
            description={t('medical.comma_separated')}
            rows={2}
            disabled={!canEdit}
            {...form.getInputProps('currentMedicationsText')}
          />
          <Textarea
            label={t('medical.anamnez')}
            rows={4}
            disabled={!canEdit}
            {...form.getInputProps('anamnez')}
          />

          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Input
              label={t('medical.blood_type')}
              placeholder="O+ / A- / AB+"
              value={form.values.bloodType}
              disabled={!canEdit}
              onChange={(v) => form.setFieldValue('bloodType', v)}
            />
            <Select
              label={t('medical.pregnancy_status')}
              value={form.values.pregnancyStatus}
              disabled={!canEdit}
              onChange={(v) =>
                form.setFieldValue(
                  'pregnancyStatus',
                  (v as typeof form.values.pregnancyStatus) ?? 'not_applicable',
                )
              }
              data={[
                { value: 'not_applicable', label: t('medical.pregnancy.not_applicable') },
                { value: 'pregnant', label: t('medical.pregnancy.pregnant') },
                { value: 'planning', label: t('medical.pregnancy.planning') },
                { value: 'lactating', label: t('medical.pregnancy.lactating') },
              ]}
            />
          </SimpleGrid>

          {canEdit && (
            <Group justify="flex-end">
              <Button type="submit" variant="primary" disabled={updateMut.isPending}>
                {t('common.save')}
              </Button>
            </Group>
          )}
        </Stack>
      </form>

      <MedicalHistorySection patientId={patientId} />
    </Stack>
  );
}
