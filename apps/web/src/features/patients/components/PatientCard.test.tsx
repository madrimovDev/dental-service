import { fireEvent, screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../../test-utils';
import { PatientCard } from './PatientCard';

const { allergiesHolder, permsHolder } = vi.hoisted(() => ({
  allergiesHolder: { current: [] as unknown[] },
  permsHolder: { current: [] as string[] },
}));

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
      allergies: allergiesHolder.current,
      telegramLinked: false,
    },
  }),
  useMedicalRecord: () => ({ data: null }),
  usePatientBalance: () => ({ data: { balance: 0, planDebt: 0, nonPlanBalance: 0 } }),
  useUpdateMedicalRecord: () => ({ mutate: vi.fn() }),
  useUnlinkPatientTelegram: () => ({ mutate: vi.fn(), isPending: false }),
  usePatientRaw: () => ({ data: null }),
  useUpdatePatient: () => ({ mutate: vi.fn(), isPending: false }),
}));

// CLI-456: 'pay' tab endi `cashier.view` bilan gate qilinadi — real Zustand store
// (default permissions: []) o'rniga mock, per-test toggle qilinadigan ro'yxat bilan.
vi.mock('@/stores/auth-store.ts', () => ({
  useAuthStore: () => ({
    hasPermission: (code: string) => permsHolder.current.includes(code),
  }),
}));

describe('PatientCard', () => {
  beforeEach(() => {
    permsHolder.current = [];
    allergiesHolder.current = [];
  });

  it('FT-06.2: «Bemor rasmi» faqat patient.edit + patient_image.upload bilan', () => {
    const view = () =>
      renderApp(
        <Routes>
          <Route path="/patients/:id" element={<PatientCard />} />
        </Routes>,
        { route: '/patients/p1' },
      );
    permsHolder.current = ['patient.edit'];
    const first = view();
    fireEvent.click(screen.getByRole('button', { name: 'Yana' }));
    expect(screen.queryByRole('menuitem', { name: /Bemor rasmi/ })).not.toBeInTheDocument();
    first.unmount();
    permsHolder.current = ['patient.edit', 'patient_image.upload'];
    view();
    fireEvent.click(screen.getByRole('button', { name: 'Yana' }));
    expect(screen.getByRole('menuitem', { name: /Bemor rasmi/ })).toBeInTheDocument();
  });

  it("bemor ismi + bo'limlarni ko'rsatadi", () => {
    permsHolder.current = ['consent.view', 'prescription.view'];
    renderApp(
      <Routes>
        <Route path="/patients/:id" element={<PatientCard />} />
      </Routes>,
      { route: '/patients/p1' },
    );
    expect(screen.getByText('Ali Valiyev')).toBeInTheDocument();
    expect(screen.getByText('Hujjatlar')).toBeInTheDocument();
  });

  it("severe anestetik allergiya bo'lganda allergiya barini ko'rsatadi", () => {
    allergiesHolder.current = [{ type: 'anesthetic', substance: 'Lidokain', severity: 'severe' }];
    renderApp(
      <Routes>
        <Route path="/patients/:id" element={<PatientCard />} />
      </Routes>,
      { route: '/patients/p1' },
    );
    // Data-driven (i18n'dan mustaqil) — allergiya bari render bo'lganini tasdiqlaydi.
    expect(screen.getByText(/Lidokain/)).toBeInTheDocument();
  });

  it("cashier.view ruxsati bo'lmasa To'lovlar bo'limi ko'rinmaydi (CLI-456)", () => {
    permsHolder.current = [];
    renderApp(
      <Routes>
        <Route path="/patients/:id" element={<PatientCard />} />
      </Routes>,
      { route: '/patients/p1' },
    );
    expect(screen.queryByText("To'lovlar")).not.toBeInTheDocument();
  });

  it("cashier.view ruxsati bilan To'lovlar bo'limi ko'rinadi (CLI-456)", () => {
    permsHolder.current = ['cashier.view'];
    renderApp(
      <Routes>
        <Route path="/patients/:id" element={<PatientCard />} />
      </Routes>,
      { route: '/patients/p1' },
    );
    expect(screen.getByRole('tab', { name: "To'lovlar" })).toBeInTheDocument();
  });
});
