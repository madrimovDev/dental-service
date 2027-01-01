import type { CreateToothStateInput, Diagnosis } from '@dental/api-client';
import { StateView, Button as UiButton } from '@dental/ui';
import {
  Alert,
  Badge,
  Button,
  Group,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Textarea,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowBack, IconHistory } from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ForbiddenState, isForbiddenError } from '@/components/ForbiddenState';
import { useAuthStore } from '@/stores/auth-store.ts';
import {
  useAddPlanStages,
  useCreatePlan,
  useCreateToothChart,
  useDiagnoses,
  useLatestToothChart,
  useRecordCompletedWork,
  useToothChartHistory,
  useTreatmentPlans,
} from '../../clinical.api';
import {
  currentOpenPlan,
  entriesToCreateInput,
  isToothDraftDirty,
  plannedTeethFromPlans,
  rebaseToothDraft,
  toothDraftConflicts,
  toothHistoryRows,
  toToothDisplayMap,
  toToothEntries,
} from '../../clinical.mappers';
import type { ToothEntry } from '../../clinical.types';
import { Odontogram, ToothLegend } from './Odontogram';
import classes from './OdontogramTab.module.css';
import { TeethHistoryModal } from './TeethHistoryModal';
import { type AddToPlanRequest, type RecordCompletedRequest, ToothPanel } from './ToothPanel';

type Props = { patientId: string };
type View = 'current' | 'plan' | 'history';

const CHAIR_KEY = 'dental.odontogram.chairMode';

const readChairMode = (): boolean => {
  try {
    return window.localStorage.getItem(CHAIR_KEY) === '1';
  } catch {
    return false;
  }
};

const writeChairMode = (on: boolean) => {
  try {
    window.localStorage.setItem(CHAIR_KEY, on ? '1' : '0');
  } catch {
    /* saqlash imkonsiz (private mode / quota) — rejim faqat joriy sessiyada */
  }
};

export function OdontogramTab({ patientId }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ru' ? 'ru' : 'uz';
  const { hasPermission, user } = useAuthStore();
  const canEdit = hasPermission('medical_record.edit');

  const chartQuery = useLatestToothChart(patientId);
  const historyQuery = useToothChartHistory(patientId);
  const catalogQuery = useDiagnoses();
  const plansQuery = useTreatmentPlans(patientId);
  const createMut = useCreateToothChart(patientId);
  const createPlanMut = useCreatePlan(patientId);
  const addStagesMut = useAddPlanStages(patientId);
  const recordMut = useRecordCompletedWork(patientId);

  const [view, setView] = useState<View>('current');
  const [chairMode, setChairMode] = useState<boolean>(readChairMode);
  const [isPrimary, setIsPrimary] = useState(false);
  // FT-01.3: tanlangan tish(lar), o'sish tartibida (Shift/⌘ yoki uzun bosish — ko'p tanlash).
  const [selectedTeeth, setSelectedTeeth] = useState<number[]>([]);
  const selectedTooth = selectedTeeth.length === 1 ? (selectedTeeth[0] ?? null) : null;
  const [multi, setMulti] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [draft, setDraft] = useState<ToothEntry[]>([]);
  const [draftNotes, setDraftNotes] = useState('');
  // CLI-191: tarix — tanlangan eski snapshot id (null = hozirgi/tahrirlash rejimi).
  const [viewingId, setViewingId] = useState<string | null>(null);

  const loaded = useRef<typeof chartQuery.data>(undefined);
  const ownTeeth = useRef(new Set<number>());
  // biome-ignore lint/correctness/useExhaustiveDependencies: faqat server xaritasi yangilanganda
  useEffect(() => {
    const next = chartQuery.data;
    if (!next) return;
    const prev = loaded.current;
    loaded.current = next;
    const base = prev ? toToothEntries(prev) : [];
    const server = toToothEntries(next);
    const lost = toothDraftConflicts(base, draft, server, ownTeeth.current);
    if (lost.length > 0) {
      notifications.show({
        color: 'yellow',
        message: t('odontogram.draft_replaced', { list: lost.join(', ') }),
      });
    }
    setDraft((cur) => rebaseToothDraft(base, cur, server));
    if (prev?.isPrimaryDentition !== next.isPrimaryDentition) setIsPrimary(next.isPrimaryDentition);
  }, [chartQuery.data]);

  const diagnosisById = useMemo(
    () => new Map<string, Diagnosis>((catalogQuery.data ?? []).map((d) => [d.id, d])),
    [catalogQuery.data],
  );

  // CLI-191: ko'rilayotgan eski snapshot (mavjud bo'lsa) — read-only.
  const viewingSnapshot = useMemo(
    () => historyQuery.data?.find((ch) => ch.id === viewingId) ?? null,
    [historyQuery.data, viewingId],
  );
  const isReadOnly = viewingSnapshot !== null;

  const displays = useMemo(
    () => toToothDisplayMap(viewingSnapshot ? toToothEntries(viewingSnapshot) : draft),
    [viewingSnapshot, draft],
  );

  const plannedTeeth = useMemo(() => plannedTeethFromPlans(plansQuery.data), [plansQuery.data]);
  const currentPlan = useMemo(() => currentOpenPlan(plansQuery.data), [plansQuery.data]);

  const toothHistory = useMemo(
    () => (selectedTooth === null ? [] : toothHistoryRows(historyQuery.data, selectedTooth)),
    [historyQuery.data, selectedTooth],
  );

  const historyOptions =
    historyQuery.data?.map((ch) => ({
      value: ch.id,
      label: new Date(ch.createdAt).toLocaleString(lang === 'ru' ? 'ru-RU' : 'uz-UZ'),
    })) ?? [];

  const markOwn = (teeth: number[]) => {
    for (const n of teeth) ownTeeth.current.add(n);
  };
  const unmarkOwn = (teeth: number[]) => {
    for (const n of teeth) ownTeeth.current.delete(n);
  };

  const save = (entries: ToothEntry[], onSaved?: () => void) => {
    const sent = entries.map((e) => e.toothNumber);
    markOwn(sent);
    const states: CreateToothStateInput[] = entriesToCreateInput(entries);
    createMut.mutate(
      { patientId, isPrimaryDentition: isPrimary, notes: draftNotes || undefined, states },
      {
        onSuccess: () => {
          setDraftNotes('');
          onSaved?.();
        },
        onError: () => unmarkOwn(sent),
      },
    );
  };

  /**
   * FT-01.3: tish → xizmat → joriy (eng so'nggi ochiq) yoki yangi reja. Narx serverda filial
   * narxidan qayta hisoblanadi (CLI-443) — client `cost` faqat narxsiz xizmat uchun zaxira.
   * Yangi tashxis qo'shilgan bo'lsa (`entries`), avval snapshot saqlanadi.
   */
  const addToPlan = (entries: ToothEntry[] | null, req: AddToPlanRequest) => {
    const teeth = selectedTeeth;
    if (teeth.length === 0 || !user?.id) return;
    const toStage = (toothNumbers: number[]) => ({
      serviceName: req.service?.name ?? req.label,
      ...(req.service ? { serviceId: req.service.id } : {}),
      toothNumbers,
      estimatedVisits: 1,
      cost: req.service?.cost ?? 0,
      ...(req.resultingToothState ? { resultingToothState: req.resultingToothState } : {}),
    });
    // 🛠 Standart: har tishga alohida bosqich (narx tish boshiga); «Bitta bosqich» — ko'prik va h.k.
    const stages = req.singleStage ? [toStage([...teeth])] : teeth.map((n) => toStage([n]));
    const done = () =>
      notifications.show({ color: 'teal', message: t('odontogram.added_to_plan') });
    const run = () => {
      if (req.target === 'current' && currentPlan) {
        addStagesMut.mutate({ planId: currentPlan.id, stages }, { onSuccess: done });
        return;
      }
      createPlanMut.mutate(
        {
          patientId,
          doctorId: user.id,
          title:
            teeth.length === 1
              ? t('odontogram.plan_title', { n: teeth[0] })
              : t('odontogram.plan_title_multi', { list: teeth.join(', ') }),
          stages,
        },
        { onSuccess: done },
      );
    };
    if (entries) save(entries, run);
    else run();
  };

  /**
   * FT-01 2-rejim «Bajarilgan ishni yozish» (CF-12): tish(lar) + xizmat → darhol bajarilgan
   * bosqich. `planId` yuborilmaydi — server joriy shifokorning joriy rejasini (yoki avto
   * «Bajarilgan ishlar» rejasini) tanlaydi (komissiya shifokorga, D-13). Narx serverda filial
   * narxidan; odontogramma/recall/reja qarzi server tomonida (X-3).
   */
  const recordCompleted = (entries: ToothEntry[] | null, req: RecordCompletedRequest) => {
    const teeth = selectedTeeth;
    if (teeth.length === 0) return;
    const toItem = (toothNumbers: number[]) => ({
      serviceId: req.service.id,
      serviceName: req.service.name,
      toothNumbers,
      estimatedVisits: 1,
      cost: req.service.cost,
      ...(req.resultingToothState ? { resultingToothState: req.resultingToothState } : {}),
    });
    const items = req.singleStage ? [toItem([...teeth])] : teeth.map((n) => toItem([n]));
    const run = () => {
      markOwn(teeth);
      recordMut.mutate(
        { items },
        {
          onSuccess: () =>
            notifications.show({ color: 'teal', message: t('odontogram.completed_recorded') }),
          onError: () => unmarkOwn(teeth),
        },
      );
    };
    const unsaved =
      draft.length > 0 && isToothDraftDirty(toToothEntries(chartQuery.data), draft, teeth)
        ? draft
        : null;
    const toSave = entries ?? unsaved;
    if (toSave) save(toSave, run);
    else run();
  };

  const changeView = (next: string) => {
    const v = next as View;
    setView(v);
    if (v !== 'history') setViewingId(null);
  };

  if (isForbiddenError(chartQuery.error)) return <ForbiddenState error={chartQuery.error} />;

  const editing = canEdit && view === 'current' && !isReadOnly;
  const panelOpen = selectedTeeth.length > 0 && !isReadOnly;
  const shownPrimary = viewingSnapshot?.isPrimaryDentition ?? isPrimary;

  return (
    <Stack gap="md">
      {chartQuery.isError && (
        <StateView
          status="error"
          title={t('states.error_title')}
          retryLabel={t('states.retry')}
          onRetry={() => chartQuery.refetch()}
        />
      )}

      {!chartQuery.data && !chartQuery.isLoading && !chartQuery.isError && (
        <Alert color="gray">{t('tooth_chart.no_chart')}</Alert>
      )}

      {view === 'history' && (
        <Select
          leftSection={<IconHistory size={16} />}
          placeholder={t('tooth_chart.view_history')}
          data={historyOptions}
          value={viewingId}
          onChange={setViewingId}
          clearable
          maw={320}
          nothingFoundMessage={t('tooth_chart.no_history')}
          comboboxProps={{ withinPortal: true }}
        />
      )}

      {isReadOnly && (
        <Alert
          color="blue"
          icon={<IconHistory size={18} />}
          withCloseButton
          onClose={() => setViewingId(null)}
        >
          <Group justify="space-between" wrap="nowrap">
            <Text size="sm">{t('tooth_chart.viewing_snapshot')}</Text>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconArrowBack size={14} />}
              onClick={() => setViewingId(null)}
            >
              {t('tooth_chart.return_to_current')}
            </Button>
          </Group>
        </Alert>
      )}

      <div className={classes.layout} data-panel={(panelOpen && !chairMode) || undefined}>
        <section className={classes.card}>
          <div className={classes.head}>
            <h2 className={classes.title}>{t('patientCard.section.teeth')}</h2>
            <ToothLegend />
            <UiButton variant="ghost" onClick={() => setHistoryOpen(true)}>
              {t('odontogram.teeth_history')}
            </UiButton>
          </div>
          <div className={classes.toolbar}>
            <SegmentedControl
              value={view}
              onChange={changeView}
              aria-label={t('odontogram.views_label')}
              data={[
                { value: 'current', label: t('odontogram.view_current') },
                { value: 'plan', label: t('odontogram.view_plan') },
                { value: 'history', label: t('odontogram.view_history') },
              ]}
            />
            <SegmentedControl
              className={classes.dentition}
              value={shownPrimary ? 'primary' : 'permanent'}
              onChange={(v) => {
                // FX-122: bu faqat ko'rinish to'plami bayrog'i — draft saqlanadi, aks holda
                // saqlash boshqa to'plamdagi barcha tish holatlarini snapshot'dan o'chirardi.
                setIsPrimary(v === 'primary');
                setSelectedTeeth([]);
              }}
              disabled={!editing}
              aria-label={t('odontogram.dentition')}
              data={[
                { value: 'permanent', label: t('tooth_chart.permanent_dentition') },
                { value: 'primary', label: t('tooth_chart.primary_dentition') },
              ]}
            />
            {editing && (
              <UiButton
                onClick={() => {
                  setMulti(!multi);
                  setSelectedTeeth([]);
                }}
              >
                {t(multi ? 'odontogram.multi_off' : 'odontogram.multi_on')}
              </UiButton>
            )}
            <UiButton
              onClick={() => {
                setChairMode(!chairMode);
                writeChairMode(!chairMode);
              }}
            >
              {t(chairMode ? 'odontogram.chair_mode_off' : 'odontogram.chair_mode')}
            </UiButton>
          </div>
          <Odontogram
            displays={displays}
            plannedTeeth={view === 'history' ? undefined : plannedTeeth}
            chairMode={chairMode}
            isPrimaryDentition={shownPrimary}
            selectedTeeth={isReadOnly ? [] : selectedTeeth}
            onSelectTooth={(n, additive) => {
              if (isReadOnly) return;
              setSelectedTeeth((cur) => {
                if (!additive && !(multi && editing)) return [n];
                return cur.includes(n)
                  ? cur.filter((x) => x !== n)
                  : [...cur, n].sort((a, b) => a - b);
              });
            }}
          />
          {selectedTeeth.length === 0 && !isReadOnly && (
            <p className={classes.hint}>
              {t(
                !editing
                  ? 'odontogram.hint_view'
                  : multi
                    ? 'odontogram.hint_multi'
                    : 'odontogram.hint_edit',
              )}
            </p>
          )}
        </section>

        {panelOpen && (
          <ToothPanel
            patientId={patientId}
            teeth={selectedTeeth}
            entries={draft}
            onEntriesChange={(next) => {
              unmarkOwn(selectedTeeth);
              setDraft(next);
            }}
            diagnosisById={diagnosisById}
            history={toothHistory}
            plans={plansQuery.data}
            lang={lang}
            chair={chairMode}
            canEdit={editing}
            canAddToPlan={Boolean(user?.id)}
            currentPlan={currentPlan}
            saving={
              createMut.isPending ||
              createPlanMut.isPending ||
              addStagesMut.isPending ||
              recordMut.isPending
            }
            onSaveOnly={(entries) => save(entries)}
            onAddToPlan={addToPlan}
            onRecordCompleted={recordCompleted}
            onClose={() => setSelectedTeeth([])}
          />
        )}
      </div>

      {historyOpen && (
        <TeethHistoryModal patientId={patientId} onClose={() => setHistoryOpen(false)} />
      )}

      {view === 'plan' && (
        <Paper
          withBorder
          p="md"
          style={{ borderRadius: 'var(--radius-card)', background: 'var(--surface)' }}
        >
          <Text fw={600} mb={6}>
            {t('odontogram.plan_teeth')}
          </Text>
          {plannedTeeth.size === 0 ? (
            <Text size="sm" c="dimmed">
              {t('odontogram.plan_empty')}
            </Text>
          ) : (
            <Group gap={8} wrap="wrap">
              {[...plannedTeeth]
                .sort((a, b) => a - b)
                .map((n) => (
                  <Badge key={n} variant="light" color="yellow" size="lg">
                    {n}
                  </Badge>
                ))}
            </Group>
          )}
        </Paper>
      )}

      {editing && (
        <Paper
          withBorder
          p="md"
          style={{
            borderRadius: 'var(--radius-card)',
            boxShadow: 'var(--shadow-sm)',
            background: 'var(--surface)',
          }}
        >
          <Stack gap="sm">
            <Textarea
              label={t('treatment_plan.notes')}
              placeholder={t('tooth_chart.notes_placeholder')}
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.currentTarget.value)}
              rows={2}
            />
            <Group justify="flex-end">
              <Button
                onClick={() => save(draft)}
                loading={createMut.isPending}
                disabled={draft.length === 0}
                style={{ minHeight: chairMode ? 'var(--tap-chair)' : undefined }}
              >
                {t('tooth_chart.save_snapshot')}
              </Button>
            </Group>
          </Stack>
        </Paper>
      )}

      {isReadOnly && viewingSnapshot.notes && (
        <Paper
          withBorder
          p="md"
          style={{ borderRadius: 'var(--radius-card)', background: 'var(--surface-2)' }}
        >
          <Group gap={6}>
            <Badge variant="light" color="blue">
              {t('treatment_plan.notes')}
            </Badge>
            <Text size="sm">{viewingSnapshot.notes}</Text>
          </Group>
        </Paper>
      )}
    </Stack>
  );
}
