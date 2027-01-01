import type { TreatmentPlanStatus, TreatmentStage } from '@dental/api-client';
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../../../test-utils';
import { StageModal } from './StageModal';

const mutate = vi.hoisted(() => vi.fn());

vi.mock('../../clinical.api', () => ({
  useUpdateStage: () => ({ mutate, isPending: false }),
  useServicePrices: (ids: string[]) => ({
    prices: new Map(ids.map((id) => [id, 150000])),
    failed: [],
  }),
}));

function stage(over: Partial<TreatmentStage> = {}): TreatmentStage {
  return {
    id: 's1',
    treatmentPlanId: 'pl1',
    sequence: 1,
    serviceId: null,
    serviceName: 'Plomba',
    toothNumbers: [11],
    estimatedVisits: 1,
    estimatedDurationMinutes: null,
    cost: '150000',
    listPrice: null,
    discountPercent: null,
    status: 'pending',
    acceptance: 'proposed',
    notes: null,
    completedAt: null,
    labOrderId: null,
    resultingToothState: null,
    ...over,
  };
}

const open = (over: Partial<TreatmentStage> = {}, planStatus: TreatmentPlanStatus = 'accepted') =>
  renderApp(
    <StageModal patientId="p1" planStatus={planStatus} stage={stage(over)} onClose={vi.fn()} />,
  );
const pick = (name: RegExp) => {
  fireEvent.click(screen.getByRole('radio', { name }));
  fireEvent.click(screen.getByRole('button', { name: 'Saqlash' }));
};

describe('StageModal acceptance (CLI-224)', () => {
  afterEach(() => mutate.mockReset());

  it('proposed stage: «Bemor rozi» acceptance=accepted yuboradi', () => {
    open();
    pick(/bemor rozi/i);
    expect(mutate).toHaveBeenCalledWith({ id: 's1', acceptance: 'accepted' }, expect.anything());
  });

  it('proposed stage: «Bemor rad etdi» acceptance=rejected yuboradi', () => {
    open();
    pick(/rad etdi/i);
    expect(mutate).toHaveBeenCalledWith({ id: 's1', acceptance: 'rejected' }, expect.anything());
  });

  it("proposed stage: «Bajarildi» yo'q; accepted: bor, «Bemor rozi» yo'q", () => {
    const { unmount } = open();
    expect(screen.queryByRole('radio', { name: 'Bajarildi' })).toBeNull();
    unmount();
    open({ acceptance: 'accepted' });
    expect(screen.queryByRole('radio', { name: /bemor rozi/i })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Bajarildi' })).toBeInTheDocument();
  });

  it("ro'yxatdagi xizmat narxi qo'lda o'zgarmaydi", () => {
    open({ serviceId: 'svc1' });
    expect(screen.queryByRole('radio', { name: 'Narxini' })).toBeNull();
  });
});

describe('StageModal resultingToothState (FX-27)', () => {
  it("tishli tugamagan bosqich: natijaviy holat tanlanadi; tishsizda yo'q", () => {
    const { unmount } = open({ resultingToothState: 'filling' });
    fireEvent.click(screen.getByRole('radio', { name: /tish holati/i }));
    expect(screen.getByRole('textbox', { name: /tish holati/i })).toHaveValue('Plomba');
    unmount();
    open({ toothNumbers: [] });
    expect(screen.queryByRole('radio', { name: /tish holati/i })).toBeNull();
  });

  it('completed bosqichda natijaviy holat tahriri yashirin', () => {
    open({ status: 'completed', acceptance: 'accepted' });
    expect(screen.queryByRole('radio')).toBeNull();
  });
});
