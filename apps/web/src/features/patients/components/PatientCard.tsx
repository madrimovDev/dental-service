import { hasFeature } from '@dental/core';
import { Button, ModalSheet, StateView, Tabs } from '@dental/ui';
import { Button as MantineButton, Menu, Stack } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  Archive,
  Camera,
  ChevronDown,
  ClipboardList,
  MessageCircleOff,
  PhoneCall,
  Users,
} from 'lucide-react';
import { lazy, type ReactNode, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { usePatientAppointments } from '@/features/clinical/clinical.api';
import { useVertical } from '@/features/settings/settings.api.ts';
import { useAuthStore } from '@/stores/auth-store.ts';
import { usePatient, usePatientBalance, useUnlinkPatientTelegram } from '../patients.api';
import { pickNextAppointment } from '../patients.mappers';
import { filterPatientTabs, type PatientTabDef } from '../visible-tabs';
import { AnamnesisCard } from './AnamnesisCard';
import { ArchivePatientModal } from './ArchivePatientModal';
import classes from './PatientCard.module.css';
import { PatientHeaderCard } from './PatientHeaderCard';
import { PatientPhotoModal } from './PatientPhotoModal';

const GeneralTab = lazy(() => import('./tabs/GeneralTab').then((m) => ({ default: m.GeneralTab })));
const MedicalTab = lazy(() => import('./tabs/MedicalTab').then((m) => ({ default: m.MedicalTab })));
const PaymentsTab = lazy(() =>
  import('./tabs/PaymentsTab').then((m) => ({ default: m.PaymentsTab })),
);
const VisitsTab = lazy(() => import('./tabs/VisitsTab').then((m) => ({ default: m.VisitsTab })));
const FamilyTab = lazy(() => import('./tabs/FamilyTab').then((m) => ({ default: m.FamilyTab })));
const RecallTab = lazy(() => import('./tabs/RecallTab').then((m) => ({ default: m.RecallTab })));

const OdontogramTab = lazy(() =>
  import('@/features/clinical/components/odontogram/OdontogramTab').then((m) => ({
    default: m.OdontogramTab,
  })),
);
const TreatmentPlansTab = lazy(() =>
  import('@/features/clinical/components/treatment-plans/TreatmentPlansTab').then((m) => ({
    default: m.TreatmentPlansTab,
  })),
);
const VisitNotesTab = lazy(() =>
  import('@/features/clinical/components/visit-notes/VisitNotesTab').then((m) => ({
    default: m.VisitNotesTab,
  })),
);
const PrescriptionsTab = lazy(() =>
  import('@/features/clinical/components/prescriptions/PrescriptionsTab').then((m) => ({
    default: m.PrescriptionsTab,
  })),
);
const ConsentTab = lazy(() =>
  import('@/features/clinical/components/consent/ConsentTab').then((m) => ({
    default: m.ConsentTab,
  })),
);
const LabOrdersTab = lazy(() =>
  import('@/features/clinical/components/lab-orders/LabOrdersTab').then((m) => ({
    default: m.LabOrdersTab,
  })),
);
const PatientImagesTab = lazy(() =>
  import('@/features/clinical/components/images/PatientImagesTab').then((m) => ({
    default: m.PatientImagesTab,
  })),
);

const SECTIONS: PatientTabDef[] = [
  {
    key: 'odontogram',
    labelKey: 'patientCard.section.teeth',
    permission: 'medical_record.view',
  },
  {
    key: 'visits',
    labelKey: 'patientCard.section.visits',
    anyPermission: ['appointment.view', 'medical_record.view'],
  },
  { key: 'payments', labelKey: 'patientCard.section.payments', permission: 'cashier.view' },
  { key: 'images', labelKey: 'patientCard.section.images', permission: 'patient_image.view' },
  { key: 'rx', labelKey: 'patientCard.section.rx', permission: 'prescription.view' },
  { key: 'docs', labelKey: 'patientCard.section.docs', permission: 'consent.view' },
  {
    key: 'lab',
    labelKey: 'patientCard.section.lab',
    permission: 'lab_order.view',
    feature: 'labOrders',
  },
];

type CardModal = 'info' | 'medical' | 'family' | 'recall' | 'photo' | 'telegram' | 'archive';

export function PatientCard() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = useAuthStore();
  const [modal, setModal] = useState<CardModal | null>(null);
  const [medicalDirty, setMedicalDirty] = useState(false);
  const canEdit = hasPermission('patient.edit');
  const canCashier = hasPermission('cashier.view');
  const patientQuery = usePatient(id);
  const balanceQuery = usePatientBalance(id, canCashier);
  const appointmentsQuery = usePatientAppointments(id, hasPermission('appointment.view'));
  const unlinkTelegram = useUnlinkPatientTelegram(id);
  const vertical = useVertical();
  const patient = patientQuery.data;

  if (patientQuery.isLoading) return <StateView status="loading" skeleton="detail" />;
  if (patientQuery.isError) {
    return (
      <StateView
        status="error"
        title={t('states.error_title')}
        retryLabel={t('states.retry')}
        onRetry={() => patientQuery.refetch()}
      />
    );
  }
  if (!patient) return null;

  const showChart = hasFeature(vertical, 'odontogram');
  const sections = filterPatientTabs(SECTIONS, hasPermission, vertical);
  const requested = searchParams.get('tab');
  const section = sections.find((s) => s.key === requested)?.key ?? sections[0]?.key;
  const hasDebt = (balanceQuery.data?.balance ?? 0) > 0;
  const sectionItems = sections.map((s) => ({
    id: s.key,
    label: (
      <>
        {t(s.key === 'odontogram' && !showChart ? 'patientCard.section.procedures' : s.labelKey)}
        {s.key === 'payments' && hasDebt && (
          <span className={classes.debt}>
            {' · '}
            {t('patients.balance_debt')}
          </span>
        )}
      </>
    ),
  }));
  const openSection = (key: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', key);
    setSearchParams(next, { replace: true });
  };

  const closeModal = () => setModal(null);
  const onSaved = () => {
    notifications.show({ message: t('patientCard.saved') });
    closeModal();
  };

  const sectionContent = (): ReactNode => {
    switch (section) {
      case 'odontogram':
        return (
          <Stack gap="md">
            {showChart && <OdontogramTab key={id} patientId={id} />}
            <TreatmentPlansTab patientId={id} />
          </Stack>
        );
      case 'visits':
        return hasPermission('medical_record.view') ? (
          <VisitNotesTab patientId={id} />
        ) : (
          <VisitsTab patientId={id} />
        );
      case 'payments':
        return <PaymentsTab patientId={id} />;
      case 'images':
        return <PatientImagesTab patientId={id} />;
      case 'rx':
        return <PrescriptionsTab patientId={id} />;
      case 'docs':
        return <ConsentTab patientId={id} />;
      case 'lab':
        return <LabOrdersTab patientId={id} />;
      default:
        return (
          <StateView
            status="forbidden"
            title={t('patientCard.no_sections_title')}
            description={t('patientCard.no_sections_desc')}
          />
        );
    }
  };

  const sheets: Partial<Record<CardModal, { title: string; content: ReactNode }>> = {
    info: {
      title: t('patientCard.menu.info_title'),
      content: <GeneralTab patient={patient} onSaved={onSaved} />,
    },
    medical: {
      title: t('patientCard.anamnesis.title'),
      content: (
        <>
          <AnamnesisCard
            patientId={id}
            canEdit={hasPermission('medical_record.edit')}
            locked={medicalDirty}
          />
          <MedicalTab patientId={id} onSaved={onSaved} onDirtyChange={setMedicalDirty} />
        </>
      ),
    },
    family: { title: t('patientCard.menu.family'), content: <FamilyTab patientId={id} /> },
    recall: { title: t('patientCard.menu.recall'), content: <RecallTab patientId={id} /> },
  };
  const sheet = modal ? sheets[modal] : undefined;

  return (
    <div className={classes.page}>
      <PatientHeaderCard
        patient={patient}
        showDiscount={canCashier}
        nextVisitAt={pickNextAppointment(appointmentsQuery.data ?? [])?.startTime}
        actions={
          <>
            <Button onClick={() => setModal('info')}>{t('patientCard.menu.info')}</Button>
            <Menu shadow="md" position="bottom-end" transitionProps={{ duration: 0 }}>
              <Menu.Target>
                <MantineButton
                  bg="var(--primary-tint)"
                  c="var(--primary)"
                  h={48}
                  fz="var(--text-base)"
                  fw="var(--fw-bold)"
                  rightSection={<ChevronDown size={16} />}
                >
                  {t('patients.more')}
                </MantineButton>
              </Menu.Target>
              <Menu.Dropdown>
                {hasPermission('medical_record.view') && (
                  <Menu.Item
                    leftSection={<ClipboardList size={16} />}
                    onClick={() => setModal('medical')}
                  >
                    {t('patientCard.anamnesis.title')}
                    <span className={classes.menuNote}>{t('patientCard.anamnesis.note')}</span>
                  </Menu.Item>
                )}
                <Menu.Item leftSection={<Users size={16} />} onClick={() => setModal('family')}>
                  {t('patientCard.menu.family')}
                </Menu.Item>
                {hasPermission('recall.view') && (
                  <Menu.Item
                    leftSection={<PhoneCall size={16} />}
                    onClick={() => setModal('recall')}
                  >
                    {t('patientCard.menu.recall')}
                  </Menu.Item>
                )}
                {canEdit && hasPermission('patient_image.upload') && (
                  <Menu.Item leftSection={<Camera size={16} />} onClick={() => setModal('photo')}>
                    {t('patientCard.photo_title')}
                    <span className={classes.menuNote}>{t('patientCard.photo_note')}</span>
                  </Menu.Item>
                )}
                {canEdit && patient.telegramLinked && (
                  <Menu.Item
                    leftSection={<MessageCircleOff size={16} />}
                    onClick={() => setModal('telegram')}
                  >
                    {t('patientCard.telegram.unlink')}
                  </Menu.Item>
                )}
                {hasPermission('patient.delete') && !patient.archived && (
                  <Menu.Item
                    color="red"
                    leftSection={<Archive size={16} />}
                    onClick={() => setModal('archive')}
                  >
                    {t('common.archive')}
                  </Menu.Item>
                )}
              </Menu.Dropdown>
            </Menu>
          </>
        }
      />

      {sections.length > 0 && (
        <Tabs variant="pill" items={sectionItems} value={section ?? ''} onChange={openSection} />
      )}
      <Suspense fallback={null}>{sectionContent()}</Suspense>

      <ModalSheet
        opened={!!sheet}
        onClose={closeModal}
        title={sheet?.title ?? ''}
        closeLabel={t('common.close')}
        size={720}
      >
        <Suspense fallback={null}>{sheet?.content}</Suspense>
      </ModalSheet>
      {modal === 'photo' && <PatientPhotoModal opened onClose={closeModal} patientId={id} />}
      {modal === 'archive' && <ArchivePatientModal patient={patient} onClose={closeModal} />}
      <ModalSheet
        opened={modal === 'telegram'}
        onClose={closeModal}
        title={t('patientCard.telegram.title')}
        closeLabel={t('common.close')}
        size={440}
        actions={
          <>
            <Button onClick={closeModal}>{t('common.cancel')}</Button>
            <Button
              variant="danger"
              disabled={unlinkTelegram.isPending}
              onClick={() =>
                unlinkTelegram.mutate(undefined, {
                  onSuccess: () => {
                    notifications.show({ message: t('patientCard.telegram.done') });
                    closeModal();
                  },
                })
              }
            >
              {t('patientCard.telegram.unlink')}
            </Button>
          </>
        }
      >
        {t('patientCard.telegram.hint')}
      </ModalSheet>
    </div>
  );
}
