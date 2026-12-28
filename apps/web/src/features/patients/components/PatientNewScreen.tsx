import { AlertBanner, Button, Card, Input, PageHead, PhoneInput, Select } from '@dental/ui';
import { Checkbox, NumberInput, SegmentedControl, TagsInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { ChevronLeft } from 'lucide-react';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth-store';
import { useAddFirstAllergy, useCreatePatient, usePhoneCheck } from '../patients.api';
import { type PatientFormValues, patientFormSchema } from '../patients.schema';
import classes from './PatientNewScreen.module.css';

const ALLERGY_ANSWERS = ['no', 'yes', 'unknown'] as const;
type AllergyAnswer = (typeof ALLERGY_ANSWERS)[number];

const MAIN_FIELDS = ['fullName', 'phone', 'dateOfBirth', 'gender'];

export function PatientNewScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const createMut = useCreatePatient();
  // FT-04.3 (D-2): doimiy chegirma — faqat `discount.give` bilan (tahrir formasi bilan bir xil;
  // server maydon-gate'i 403 `discount.forbidden`). Huquqsiz kalit umuman yuborilmaydi.
  const canDiscount = useAuthStore((s) => s.hasPermission('discount.give'));
  const [discountPct, setDiscountPct] = useState<number | ''>('');
  const canAllergy = useAuthStore((s) => s.hasPermission('medical_record.edit'));
  const allergyMut = useAddFirstAllergy();
  const [allergyAnswer, setAllergyAnswer] = useState<AllergyAnswer>('unknown');
  const [allergyName, setAllergyName] = useState('');
  const [allergyError, setAllergyError] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  const form = useForm<PatientFormValues>({
    initialValues: {
      fullName: '',
      dateOfBirth: '',
      gender: undefined,
      phone: '',
      phoneSecondary: '',
      passport: '',
      address: '',
      notes: '',
      tags: [],
      source: '',
      insurance: { provider: '', policyNumber: '' },
      allowEmergencyRecall: false,
    },
    validate: zod4Resolver(patientFormSchema),
  });

  // Zod refine (CLI-469) validatsiya xabari — raw i18n kalitni t() orqali tarjima qiladi.
  const insuranceError = (key: 'insurance.provider' | 'insurance.policyNumber') => {
    const err = form.errors[key];
    return typeof err === 'string' ? t(err) : err;
  };

  // UI-R6: telefon dublikat tekshiruvi. Dublikat topilsa — «Uni ochish» yoki «Baribir yangi
  // (oila a'zosi)» tanlanmaguncha saqlash to'xtatiladi (oila a'zolari bitta raqamni ulashadi,
  // shuning uchun bloklash emas, ongli tanlov).
  const phoneValue = form.values.phone ?? '';
  const phoneCheck = usePhoneCheck(phoneValue);
  const dupMatches = phoneCheck.data?.matches ?? [];
  // FU-23: `patient.view_pii`siz server ism qaytarmaydi — faqat son (`matches` bo'sh).
  const dupCount = phoneCheck.data?.count ?? dupMatches.length;
  const [ackedPhone, setAckedPhone] = useState<string | null>(null);
  const [dupBlocked, setDupBlocked] = useState(false);
  const showDup = dupCount > 0 && ackedPhone !== phoneValue;

  const substance = canAllergy && allergyAnswer === 'yes' ? allergyName.trim() : '';
  const finish = (patientId: string) => {
    if (!substance) {
      navigate(`/patients/${patientId}`);
      return;
    }
    allergyMut.mutate(
      { patientId, substance },
      {
        onSuccess: () => navigate(`/patients/${patientId}`),
        onError: () => setCreatedId(patientId),
      },
    );
  };

  const submit = form.onSubmit(
    (values) => {
      if (canAllergy && allergyAnswer === 'yes' && !substance) {
        setAllergyError(true);
        return;
      }
      if (createdId) {
        finish(createdId);
        return;
      }
      if (showDup) {
        setDupBlocked(true);
        return;
      }
      // Zod refine kafolatlaydi: provider bo'lmasa, coverageType/expiryDate/isActive ham bo'sh
      // bo'lishi shart (aks holda form submit bo'lmaydi) — shu sabab bu yerda xavfsiz tashlanadi.
      const insurance = values.insurance?.provider ? values.insurance : null;
      createMut.mutate(
        {
          fullName: values.fullName,
          dateOfBirth: values.dateOfBirth || undefined,
          gender: values.gender,
          phone: values.phone || undefined,
          phoneSecondary: values.phoneSecondary || undefined,
          passport: values.passport || undefined,
          address: values.address || undefined,
          notes: values.notes || undefined,
          tags: values.tags,
          source: values.source || undefined,
          insurance,
          allowEmergencyRecall: values.allowEmergencyRecall,
          ...(canDiscount && typeof discountPct === 'number' && discountPct > 0
            ? { defaultDiscountPercent: discountPct }
            : {}),
        },
        { onSuccess: (p) => finish(p.id) },
      );
    },
    (errors) => {
      if (Object.keys(errors).some((k) => !MAIN_FIELDS.includes(k))) setMoreOpen(true);
    },
  );

  return (
    <form onSubmit={submit} className={classes.page}>
      <button
        type="button"
        className={classes.backLink}
        onClick={() => navigate('/patients')}
        data-testid="back-link"
      >
        <ChevronLeft size={16} />
        <span>{t('patients.title')}</span>
      </button>
      <PageHead title={t('patients.create')} />

      <Card>
        <div className={classes.fields}>
          <fieldset className={classes.group} disabled={!!createdId}>
            <div className={`${classes.fieldWrap} ${classes.required}`}>
              <Input
                label={t('patients.form.full_name')}
                value={form.values.fullName}
                error={form.errors.fullName}
                onChange={(v) => form.setFieldValue('fullName', v)}
              />
            </div>
            <div className={`${classes.phoneWrap} ${classes.required}`}>
              <PhoneInput
                label={t('patients.form.phone')}
                required
                {...form.getInputProps('phone')}
                onChange={(v) => {
                  form.setFieldValue('phone', v);
                  setDupBlocked(false);
                }}
              />
            </div>
            {showDup && (
              <div className={classes.dupBox} data-testid="phone-dup">
                <AlertBanner tier={2} title={t('patientsList.dup_title')}>
                  {dupMatches.length > 0
                    ? t('patientsList.dup_desc', {
                        names: dupMatches.map((m) => m.fullName).join(', '),
                      })
                    : t('patients.dup_desc_count', { count: dupCount })}
                </AlertBanner>
                <div className={classes.dupActions}>
                  {dupMatches.map((m) => (
                    <Button key={m.id} size="sm" onClick={() => navigate(`/patients/${m.id}`)}>
                      {t('patientsList.dup_open')}
                      {dupMatches.length > 1 ? `: ${m.fullName}` : ''}
                    </Button>
                  ))}
                  <Button size="sm" variant="ghost" onClick={() => setAckedPhone(phoneValue)}>
                    {t('patientsList.dup_anyway')}
                  </Button>
                </div>
                {dupBlocked && (
                  <div className={classes.dupBlocked} role="alert">
                    {t('patientsList.dup_blocked')}
                  </div>
                )}
              </div>
            )}
            <div className={classes.grid2}>
              <div className={classes.fieldWrap}>
                <Input
                  label={t('patients.form.date_of_birth')}
                  type="date"
                  value={form.values.dateOfBirth ?? ''}
                  error={form.errors.dateOfBirth}
                  onChange={(v) => form.setFieldValue('dateOfBirth', v)}
                />
              </div>
              <div className={classes.fieldWrap}>
                <Select
                  label={t('patients.form.gender_label')}
                  placeholder={t('common.select')}
                  value={form.values.gender ?? null}
                  error={form.errors.gender}
                  onChange={(v) =>
                    form.setFieldValue('gender', (v as PatientFormValues['gender']) ?? undefined)
                  }
                  data={[
                    { value: 'male', label: t('patients.gender.male') },
                    { value: 'female', label: t('patients.gender.female') },
                    { value: 'other', label: t('patients.gender.other') },
                  ]}
                />
              </div>
            </div>
          </fieldset>

          {canAllergy && (
            <>
              <div>
                <div className={classes.question} id="allergy-question">
                  {t('patients.form.allergy_question')}
                </div>
                <SegmentedControl
                  aria-labelledby="allergy-question"
                  value={allergyAnswer}
                  onChange={(v) => setAllergyAnswer(v as AllergyAnswer)}
                  data={ALLERGY_ANSWERS.map((value) => ({
                    value,
                    label: t(`patients.form.allergy_answer.${value}`),
                  }))}
                />
              </div>
              {allergyAnswer === 'yes' && (
                <Input
                  label={t('patients.form.allergy_name')}
                  placeholder={t('patients.form.allergy_placeholder')}
                  value={allergyName}
                  error={allergyError ? t('patients.form.allergy_required') : undefined}
                  onChange={(v) => {
                    setAllergyName(v);
                    setAllergyError(false);
                  }}
                />
              )}
            </>
          )}

          <fieldset className={classes.group} disabled={!!createdId}>
            <details
              className={classes.more}
              open={moreOpen}
              onToggle={(e) => setMoreOpen(e.currentTarget.open)}
            >
              <summary>{t('patients.form.section_extra')}</summary>
              <div className={classes.fields}>
                <div className={classes.phoneWrap}>
                  <PhoneInput
                    label={t('patients.form.phone_secondary')}
                    {...form.getInputProps('phoneSecondary')}
                  />
                </div>
                <div className={classes.fieldWrap}>
                  <Input
                    label={t('patients.form.address')}
                    value={form.values.address ?? ''}
                    error={form.errors.address}
                    onChange={(v) => form.setFieldValue('address', v)}
                  />
                </div>
                <div className={classes.fieldWrap}>
                  <Select
                    label={t('patients.form.source')}
                    placeholder={t('common.select')}
                    value={form.values.source ?? null}
                    error={form.errors.source}
                    onChange={(v) => form.setFieldValue('source', v ?? '')}
                    data={[
                      { value: 'referral', label: t('patients.source.referral') },
                      { value: 'ad', label: t('patients.source.ad') },
                      { value: 'repeat', label: t('patients.source.repeat') },
                      { value: 'other', label: t('patients.source.other') },
                    ]}
                  />
                </div>
                <div className={classes.fieldWrap}>
                  <Input
                    label={t('patients.form.passport')}
                    value={form.values.passport ?? ''}
                    error={form.errors.passport}
                    onChange={(v) => form.setFieldValue('passport', v)}
                  />
                </div>
                <div className={classes.textareaWrap}>
                  <Textarea
                    label={t('patients.form.notes')}
                    rows={3}
                    {...form.getInputProps('notes')}
                  />
                </div>
                <div className={classes.textareaWrap}>
                  <TagsInput label={t('patients.form.tags')} {...form.getInputProps('tags')} />
                </div>

                <div className={classes.insuranceBlock}>
                  <div className={classes.grid2}>
                    <div className={classes.fieldWrap}>
                      <Input
                        label={t('patients.form.insurance')}
                        placeholder={t('patients.form.insurance_provider')}
                        value={form.values.insurance?.provider ?? ''}
                        error={insuranceError('insurance.provider')}
                        onChange={(v) => form.setFieldValue('insurance.provider', v)}
                      />
                    </div>
                    <div className={classes.fieldWrap}>
                      <Input
                        label={t('patients.form.insurance_policy')}
                        value={form.values.insurance?.policyNumber ?? ''}
                        error={insuranceError('insurance.policyNumber')}
                        onChange={(v) => form.setFieldValue('insurance.policyNumber', v)}
                      />
                    </div>
                    <div className={classes.fieldWrap}>
                      <Select
                        label={t('patients.form.insurance_coverage')}
                        value={form.values.insurance?.coverageType ?? null}
                        onChange={(v) =>
                          form.setFieldValue(
                            'insurance.coverageType',
                            (v as 'dental' | 'general' | 'other') || undefined,
                          )
                        }
                        data={[
                          { value: 'dental', label: t('patients.form.coverage_dental') },
                          { value: 'general', label: t('patients.form.coverage_general') },
                          { value: 'other', label: t('patients.form.coverage_other') },
                        ]}
                      />
                    </div>
                    <div className={classes.fieldWrap}>
                      <Input
                        label={t('patients.form.insurance_expiry')}
                        type="date"
                        value={form.values.insurance?.expiryDate ?? ''}
                        onChange={(v) => form.setFieldValue('insurance.expiryDate', v || undefined)}
                      />
                    </div>
                  </div>
                  <Checkbox
                    mt="sm"
                    label={t('patients.form.insurance_active')}
                    checked={form.values.insurance?.isActive ?? false}
                    onChange={(e) =>
                      form.setFieldValue('insurance.isActive', e.currentTarget.checked)
                    }
                  />
                </div>
                {/* CLI-474 (L8): favqulodda aloqaga recall/reminder fallback roziligi. */}
                <Checkbox
                  mt="md"
                  label={t('patients.form.allow_emergency_recall')}
                  description={t('patients.form.allow_emergency_recall_hint')}
                  checked={form.values.allowEmergencyRecall}
                  onChange={(e) =>
                    form.setFieldValue('allowEmergencyRecall', e.currentTarget.checked)
                  }
                />
                {canDiscount && (
                  <NumberInput
                    mt="md"
                    label={t('patients.form.default_discount')}
                    description={t('patients.form.default_discount_hint')}
                    min={0}
                    max={100}
                    decimalScale={2}
                    suffix="%"
                    value={discountPct}
                    onChange={(v) => setDiscountPct(typeof v === 'number' ? v : '')}
                  />
                )}
              </div>
            </details>
          </fieldset>
        </div>
      </Card>

      {createdId && (
        <AlertBanner tier={2} title={t('patients.form.allergy_failed_title')}>
          {t('patients.form.allergy_failed')}
        </AlertBanner>
      )}
      <div className={classes.actions}>
        <Button onClick={() => navigate(createdId ? `/patients/${createdId}` : '/patients')}>
          {t(createdId ? 'patients.form.open_card' : 'common.cancel')}
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={createMut.isPending || allergyMut.isPending}
        >
          {t(createdId ? 'patients.form.allergy_retry' : 'common.save')}
        </Button>
      </div>
    </form>
  );
}
