import { searchVariants } from '@dental/core';
import { Avatar, Button, Card, Input, PageHead, PatientFlag, StateView, Tabs } from '@dental/ui';
import { ActionIcon, Button as MantineButton, Menu, Pagination } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import {
  Archive,
  CalendarPlus,
  ChevronDown,
  FileSpreadsheet,
  MoreVertical,
  Plus,
  Search,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { lastCallResult } from '@/features/recalls/recalls.mappers';
import { formatNumber } from '@/lib/format.ts';
import { useAuthStore } from '@/stores/auth-store.ts';
import { usePatients } from '../patients.api';
import { formatVisitDay, formatVisitTime } from '../patients.mappers';
import type { PatientListItem } from '../patients.types';
import { ArchivePatientModal } from './ArchivePatientModal';
import { CallResultStrip } from './CallResultStrip';
import { PatientImportModal } from './PatientImportModal';
import classes from './PatientsListScreen.module.css';

export function PatientsListScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [importOpen, setImportOpen] = useState(false);
  const [archiving, setArchiving] = useState<PatientListItem | null>(null);
  const [calling, setCalling] = useState<PatientListItem | null>(null);
  const { hasPermission } = useAuthStore();
  // Filtrlar URL'da — bemor kartasidan qaytganda qidiruv/sahifa saqlanadi (UI-1 qoidasi).
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get('q') ?? '';
  const archived = searchParams.get('archived') === '1';
  const canDebt = hasPermission('cashier.view');
  const canRecall = hasPermission('recall.view');
  // FU-24: «Qarzdorlar» filtri URL'da (kartadan qaytganda saqlanadi).
  const debtOnly = canDebt && searchParams.get('debt') === '1' && !archived;
  const recallOnly = canRecall && searchParams.get('recall') === '1' && !archived && !debtOnly;
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [search] = useDebouncedValue(searchInput.trim(), 300);
  // URL tashqaridan o'zgarsa (havola, orqaga) — kiritish maydonini moslash.
  // biome-ignore lint/correctness/useExhaustiveDependencies: faqat URL o'zgarganda sinxronlanadi
  useEffect(() => {
    if (urlSearch !== searchInput.trim()) setSearchInput(urlSearch);
  }, [urlSearch]);
  const { data, isLoading, isError, refetch } = usePatients({
    search,
    archived,
    debt: debtOnly,
    recall: recallOnly,
    page,
  });
  const items = data?.items ?? [];
  const canCreate = hasPermission('patient.create');
  const canBook = hasPermission('appointment.create');
  const canImport = hasPermission('patient.import');
  const canArchive = hasPermission('patient.delete');
  const canCall = hasPermission('recall.manage');
  const canPlans = hasPermission('medical_record.view') && hasPermission('cashier.view');
  const canRx = hasPermission('prescription.view') && hasPermission('cashier.view');
  // «Keyingi tashrif» ustuni faqat yozilishlarni ko'ra oladigan rolga (server ham null qaytaradi).
  const showVisits = hasPermission('appointment.view');
  // PT-03: telefon/passport bo'yicha qidiruv faqat view_pii bilan ishlaydi — placeholder buni aytadi.
  const canSearchPii = hasPermission('patient.view_pii');
  // Kirill↔lotin: qidiruv o'zgartirilgan variantni ham topishini ko'rsatamiz.
  // Izoh — boshqa yozuvdagi (lotin↔kirill) birinchi variant; katta-kichik harf variantlari emas.
  const inputIsCyr = /[\u0400-\u04FF]/.test(searchInput);
  const alsoVariant = searchVariants(searchInput).find(
    (v) => /[\u0400-\u04FF]/.test(v) !== inputIsCyr,
  );

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next, { replace: true });
  };
  const setPage = (p: number) => updateParams({ page: p > 1 ? String(p) : null });
  const onSearch = (v: string) => {
    setSearchInput(v);
    updateParams({ q: v.trim() || null, page: null });
  };
  const setSegment = (id: string) => {
    setCalling(null);
    updateParams({
      debt: id === 'debt' ? '1' : null,
      recall: id === 'recall' ? '1' : null,
      archived: id === 'archived' ? '1' : null,
      page: null,
    });
  };
  const segments = [
    { id: 'all', label: t('patients.filter.all') },
    ...(canRecall ? [{ id: 'recall', label: t('patients.filter.recall') }] : []),
    ...(canDebt ? [{ id: 'debt', label: t('patients.filter.debt') }] : []),
  ];
  const segment = debtOnly ? 'debt' : recallOnly ? 'recall' : 'all';
  const filtered = !!search || segment !== 'all' || archived;
  const rowMenu = !archived && (canBook || canArchive);
  const columns = [
    'minmax(0, 1.5fr)',
    'minmax(150px, 1fr)',
    ...(showVisits ? ['minmax(110px, 1fr)'] : []),
    ...(recallOnly
      ? ['minmax(120px, 1fr)', ...(canCall ? ['170px'] : [])]
      : [...(showVisits ? ['minmax(130px, 1fr)'] : []), ...(canDebt ? ['110px'] : [])]),
    ...(rowMenu ? ['44px'] : []),
  ];
  const grid = { '--cols': columns.join(' ') } as CSSProperties;

  return (
    <div>
      <PageHead
        title={t(archived ? 'patients.archived_title' : 'patients.title')}
        actions={
          <>
            {canPlans && (
              <Button size="sm" variant="ghost" onClick={() => navigate('/plans')}>
                {t('nav.role.plans')}
              </Button>
            )}
            {canRx && (
              <Button size="sm" variant="ghost" onClick={() => navigate('/rx')}>
                {t('nav.rx')}
              </Button>
            )}
            {(canImport || canArchive) && (
              <Menu shadow="md" position="bottom-end" transitionProps={{ duration: 0 }}>
                <Menu.Target>
                  <MantineButton variant="light" rightSection={<ChevronDown size={16} />}>
                    {t('patients.more')}
                  </MantineButton>
                </Menu.Target>
                <Menu.Dropdown>
                  {canImport && (
                    <Menu.Item
                      leftSection={<FileSpreadsheet size={16} />}
                      onClick={() => setImportOpen(true)}
                    >
                      {t('patients.import_button')}
                    </Menu.Item>
                  )}
                  {canArchive && (
                    <Menu.Item
                      leftSection={<Archive size={16} />}
                      onClick={() => setSegment(archived ? 'all' : 'archived')}
                    >
                      {t(archived ? 'patients.show_active' : 'patients.archived_title')}
                    </Menu.Item>
                  )}
                </Menu.Dropdown>
              </Menu>
            )}
            {canCreate && (
              <Button
                size="sm"
                variant="primary"
                iconLeft={<Plus size={16} />}
                onClick={() => navigate('/patients/new')}
              >
                {t('patients.create')}
              </Button>
            )}
          </>
        }
      />

      <Card bodyless>
        {calling && (
          <CallResultStrip
            key={calling.id}
            patient={calling}
            canBook={canBook}
            onClose={() => setCalling(null)}
          />
        )}
        <div className={classes.toolbar}>
          <div className={classes.searchField}>
            <Input
              icon={<Search size={16} />}
              placeholder={
                canSearchPii
                  ? t('patients.search_placeholder')
                  : t('patientsList.search_placeholder_name')
              }
              value={searchInput}
              onChange={onSearch}
            />
            {alsoVariant && (
              <div className={classes.alsoFound}>
                {t('patientsList.also_found', { variant: alsoVariant })}
              </div>
            )}
          </div>
          {!archived && segments.length > 1 && (
            <Tabs variant="pill" items={segments} value={segment} onChange={setSegment} />
          )}
        </div>

        {isLoading ? (
          <StateView status="loading" skeleton="table" />
        ) : isError ? (
          <StateView
            status="error"
            title={t('states.error_title')}
            retryLabel={t('states.retry')}
            onRetry={() => refetch()}
          />
        ) : items.length === 0 ? (
          filtered ? (
            <div className={classes.foot}>{t('patients.not_found_hint')}</div>
          ) : (
            <StateView
              status="empty"
              title={t('patients.empty_title')}
              description={canImport ? t('patients.empty_desc') : undefined}
              action={
                canCreate ? (
                  <Button
                    variant="primary"
                    iconLeft={<Plus size={16} />}
                    onClick={() => navigate('/patients/new')}
                  >
                    {t('patients.create')}
                  </Button>
                ) : undefined
              }
            />
          )
        ) : (
          <div style={grid}>
            <div className={classes.tableHead}>
              <span>{t('patients.col.patient')}</span>
              <span>{t('patients.col.phone')}</span>
              {showVisits && <span>{t('patients.col.last_visit')}</span>}
              {recallOnly ? (
                <span>{t('patients.col.call')}</span>
              ) : (
                <>
                  {showVisits && <span>{t('patients.col.next_visit')}</span>}
                  {canDebt && <span className={classes.num}>{t('patients.col.debt')}</span>}
                </>
              )}
            </div>
            {items.map((p) => (
              // biome-ignore lint/a11y/useSemanticElements: grid row carries nested action buttons; a <button> cannot wrap them (invalid HTML)
              <div
                key={p.id}
                className={classes.row}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/patients/${p.id}`)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') navigate(`/patients/${p.id}`);
                }}
              >
                <div className={classes.patientCell}>
                  <Avatar name={p.fullName} />
                  <div className={classes.identity}>
                    <div className={classes.nameRow}>
                      <span className={classes.name}>{p.fullName}</span>
                      {p.tags[0] && <span className={classes.tagPill}>{p.tags[0]}</span>}
                    </div>
                    {/* UI-R6: belgilar — rang + MATN (faqat rangga tayanilmaydi). */}
                    <div className={classes.flags}>
                      {p.age != null && (
                        <span className={classes.age}>
                          {t('patientsList.age', { count: p.age })}
                        </span>
                      )}
                      {p.flags.allergy && (
                        <PatientFlag level="critical">
                          {[
                            t('patientsList.flag_allergy'),
                            p.allergies.map((a) => a.substance).join(', '),
                          ]
                            .filter(Boolean)
                            .join(': ')}
                        </PatientFlag>
                      )}
                      {p.flags.noShows > 0 && (
                        // CLI-474 (L7): chegaradan oshgan bo'lsa (`flagged`) — qizil daraja.
                        <PatientFlag level={p.flagged ? 'critical' : 'attention'}>
                          {t('patientsList.flag_no_shows', { count: p.flags.noShows })}
                        </PatientFlag>
                      )}
                      {p.flags.telegram && (
                        <PatientFlag level="info">{t('patientsList.flag_telegram')}</PatientFlag>
                      )}
                    </div>
                  </div>
                </div>

                <span className={classes.cell} data-label={t('patients.col.phone')}>
                  {p.phone ?? <span className={classes.empty}>—</span>}
                </span>

                {showVisits && (
                  <span className={classes.cell} data-label={t('patients.col.last_visit')}>
                    {p.lastVisitAt ? (
                      formatVisitDay(p.lastVisitAt, i18n.language, t)
                    ) : (
                      <span className={classes.empty}>{t('patientsList.no_visits')}</span>
                    )}
                  </span>
                )}

                {recallOnly ? (
                  <>
                    <span className={classes.cell} data-label={t('patients.col.call')}>
                      {lastCallResult(p.recall?.notes ?? null) ?? (
                        <span className={classes.empty}>{t('patientsList.call.none')}</span>
                      )}
                    </span>
                    {canCall && (
                      <Button
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCalling(p);
                        }}
                      >
                        {t('patientsList.call.write')}
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    {showVisits && (
                      <span className={classes.cell} data-label={t('patients.col.next_visit')}>
                        {p.nextAppointmentAt ? (
                          formatVisitTime(p.nextAppointmentAt, i18n.language, t)
                        ) : (
                          <span className={classes.empty}>{t('patientsList.not_booked')}</span>
                        )}
                      </span>
                    )}
                    {canDebt && (
                      <span
                        className={`${classes.cell} ${classes.num}`}
                        data-label={t('patients.col.debt')}
                        data-debt={(p.balance ?? 0) > 0}
                      >
                        {formatNumber(Math.max(0, p.balance ?? 0))}
                      </span>
                    )}
                  </>
                )}

                {rowMenu && (
                  <div className={classes.rowMenu}>
                    <Menu shadow="md" position="bottom-end" transitionProps={{ duration: 0 }}>
                      <Menu.Target>
                        <ActionIcon
                          variant="subtle"
                          color="gray"
                          size={44}
                          aria-label={t('patients.more')}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreVertical size={18} />
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown onClick={(e) => e.stopPropagation()}>
                        {canBook && (
                          <Menu.Item
                            leftSection={<CalendarPlus size={16} />}
                            onClick={() => navigate(`/appointments/new?patientId=${p.id}`)}
                          >
                            {t('patientsList.book')}
                          </Menu.Item>
                        )}
                        {canArchive && (
                          <Menu.Item
                            color="red"
                            leftSection={<Archive size={16} />}
                            onClick={() => setArchiving(p)}
                          >
                            {t('common.archive')}
                          </Menu.Item>
                        )}
                      </Menu.Dropdown>
                    </Menu>
                  </div>
                )}
              </div>
            ))}
            {data && (
              <div className={classes.foot}>{t('patients.count', { count: data.meta.total })}</div>
            )}
          </div>
        )}
      </Card>

      {data && data.meta.total > data.meta.pageSize && (
        <Pagination
          className={classes.pagination}
          total={Math.ceil(data.meta.total / data.meta.pageSize)}
          value={page}
          onChange={setPage}
        />
      )}
      <PatientImportModal opened={importOpen} onClose={() => setImportOpen(false)} />
      <ArchivePatientModal patient={archiving} onClose={() => setArchiving(null)} />
    </div>
  );
}
