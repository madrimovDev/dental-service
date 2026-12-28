import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../../test-utils';
import { PatientHeaderCard } from './PatientHeaderCard';

const patient = {
  fullName: 'Ali Valiyev',
  phone: '+998901234567',
  age: 30,
  genderLabel: 'Erkak',
  tags: [],
  allergies: [],
  defaultDiscountPercent: null,
};

describe('PatientHeaderCard', () => {
  it("FT-04.3: doimiy chegirma bo'lsa sarlavhada «Doimiy chegirma 10%» belgisi", () => {
    renderApp(
      <PatientHeaderCard patient={{ ...patient, defaultDiscountPercent: 10 }} showDiscount />,
    );
    expect(screen.getByTestId('patient-discount-badge')).toHaveTextContent(/Doimiy chegirma.*10%/);
  });

  it("FT-04.3: chegirma yo'q (null/0) — belgi ko'rinmaydi", () => {
    renderApp(
      <PatientHeaderCard patient={{ ...patient, defaultDiscountPercent: null }} showDiscount />,
    );
    expect(screen.queryByTestId('patient-discount-badge')).not.toBeInTheDocument();
    renderApp(
      <PatientHeaderCard patient={{ ...patient, defaultDiscountPercent: 0 }} showDiscount />,
    );
    expect(screen.queryByTestId('patient-discount-badge')).not.toBeInTheDocument();
  });
});
