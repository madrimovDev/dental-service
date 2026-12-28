import { ApiError } from '@dental/api-client';
import { ROLE_TEMPLATES } from '@dental/core';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../../test-utils';
import { PatientCard } from './PatientCard';

const h = vi.hoisted(() => ({
  perms: [] as string[],
  medical: null as unknown,
  plans: { data: [] as unknown, error: null as unknown },
  confirm: vi.fn(),
}));

const permsFor = (key: string): string[] => {
  const tpl = ROLE_TEMPLATES.find((r) => r.templateKey === key);
  if (!tpl) throw new Error(key);
  return [...tpl.permissions];
};

vi.mock('../patients.api', () => ({
  usePatient: () => ({
    data: {
      id: 'p1',
      fullName: 'Ali Valiyev',
      phone: '+998901234567',
      phoneSecondary: null,
      dateOfBirthFormatted: null,
      age: null,
      genderLabel: '',
      passport: null,
      address: null,
      notes: null,
      tags: [],
      source: null,
      insurance: null,
      archived: false,
      allergies: [{ type: 'medication', substance: 'Penitsillin', severity: 'severe' }],
      telegramLinked: false,
    },
  }),
  useMedicalRecord: () => ({ data: h.medical }),
  usePatientBalance: () => ({ data: { balance: 250000, planDebt: 250000, nonPlanBalance: 0 } }),
  useConfirmMedicalRecord: () => ({ mutate: h.confirm, isPending: false }),
  useUpdateMedicalRecord: () => ({ mutate: vi.fn() }),
  useUnlinkPatientTelegram: () => ({ mutate: vi.fn(), isPending: false }),
  usePatientRaw: () => ({ data: null }),
  useUpdatePatient: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/features/clinical/clinical.api', async (orig) => ({
  ...(await orig<typeof import('@/features/clinical/clinical.api')>()),
  useTreatmentPlans: () => ({
    data: h.plans.data,
    error: h.plans.error,
    isLoading: false,
    isError: !!h.plans.error,
  }),
  useVisitNotes: () => ({ data: [], isLoading: false, isError: false }),
  useDiagnoses: () => ({ data: [] }),
  useLatestToothChart: () => ({ data: undefined, isLoading: false, isError: false }),
  usePatientAppointments: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/features/clinical/components/prescriptions/PrescriptionsTab', () => ({
  PrescriptionsTab: () => <div data-testid="rx-content" />,
}));
vi.mock('@/features/clinical/components/lab-orders/LabOrdersTab', () => ({
  LabOrdersTab: () => <div data-testid="lab-content" />,
}));

vi.mock('@/features/clinical/components/odontogram/OdontogramTab', () => ({
  OdontogramTab: () => <div data-testid="odontogram-content" />,
}));
vi.mock('./tabs/MedicalTab', () => ({ MedicalTab: () => null }));

vi.mock('@/stores/auth-store.ts', () => ({
  useAuthStore: () => ({ hasPermission: (code: string) => h.perms.includes(code) }),
}));

const mount = () =>
  renderApp(
    <Routes>
      <Route path="/patients/:id" element={<PatientCard />} />
    </Routes>,
    { route: '/patients/p1' },
  );

const openAnamnesis = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Yana' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Sog'liq anketasi/ }));
};

describe('PatientCard — bo’limlar, rol bo’yicha (real rol shablonlari)', () => {
  beforeEach(() => {
    h.medical = {
      confirmedAt: null,
      allergies: [{ type: 'medication', substance: 'Penitsillin', severity: 'severe' }],
    };
    h.plans = { data: [], error: null };
    h.confirm.mockReset();
  });

  it('Doctor: To’lovlardan tashqari barcha bo’limlarni ko’radi', () => {
    h.perms = permsFor('doctor');
    mount();
    expect(screen.getAllByRole('tab').map((el) => el.textContent)).toEqual([
      'Tishlar',
      'Tashriflar',
      'Suratlar',
      'Retseptlar',
      'Hujjatlar',
      'Laboratoriya',
    ]);
  });

  it('allergiya sarlavhada doimiy turadi (barcha bo’limlarda)', () => {
    h.perms = permsFor('doctor');
    mount();
    expect(screen.getByText(/Allergiya: Penitsillin/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Retseptlar' }));
    expect(screen.getByText(/Allergiya: Penitsillin/)).toBeInTheDocument();
  });

  it('Receptionist: «Tishlar» bo’limi va sog’liq anketasi YO’Q, To’lovlar bor', () => {
    h.perms = permsFor('receptionist');
    h.medical = undefined; // medical_record.view yo'q — so'rov yuborilmaydi
    mount();
    expect(screen.queryByRole('tab', { name: 'Tishlar' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /To'lovlar/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Yana' }));
    expect(screen.queryByRole('menuitem', { name: /Sog'liq anketasi/ })).not.toBeInTheDocument();
  });

  it('medical_record.view yo’q (FU-41: Branch Manager endi unga ega, shuning uchun shablondan olib tashlandi) — Retseptlar va Laboratoriya ochiladi', async () => {
    h.perms = permsFor('branch_manager').filter((p) => !p.startsWith('medical_record.'));
    h.medical = undefined;
    mount();
    expect(screen.queryByRole('tab', { name: 'Tishlar' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Retseptlar' }));
    expect(await screen.findByTestId('rx-content')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Laboratoriya' }));
    expect(await screen.findByTestId('lab-content')).toBeInTheDocument();
  });

  it('Technician: faqat Laboratoriya bo’limi va uning mazmuni ko’rinadi', async () => {
    h.perms = permsFor('technician');
    h.medical = undefined;
    mount();
    expect(screen.getAllByRole('tab')).toHaveLength(1);
    expect(await screen.findByTestId('lab-content')).toBeInTheDocument();
    expect(screen.queryByTestId('rx-content')).not.toBeInTheDocument();
  });

  it('Nurse: medical_record.view bor, edit yo’q — anketa ko’rinadi, tasdiqlash tugmasi YO’Q', async () => {
    h.perms = permsFor('nurse');
    mount();
    openAnamnesis();
    expect(await screen.findByText(/Hali to'ldirilmagan/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /tasdiqlash/i })).not.toBeInTheDocument();
  });

  it('Doctor: «tasdiqlash» tugmasi mutatsiyani chaqiradi', async () => {
    h.perms = permsFor('doctor');
    mount();
    openAnamnesis();
    fireEvent.click(await screen.findByRole('button', { name: /tasdiqlash/i }));
    expect(h.confirm).toHaveBeenCalledTimes(1);
  });

  it('server 403 (rejalar) -> forbidden holati, «reja yo’q» emas', async () => {
    h.perms = permsFor('doctor');
    h.plans = { data: undefined, error: new ApiError('forbidden', 'no', 403) };
    mount();
    await waitFor(() => expect(document.querySelector('[data-state="forbidden"]')).not.toBeNull());
  });
});
