import { ApiError } from '@dental/api-client';
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../../test-utils';

// --- Mocklar (T5 characterization: re-skin xulqni o'zgartirmaydi) ---

const mockHasPermission = vi.fn((_p: string) => true);

vi.mock('@/stores/auth-store.ts', () => ({
  useAuthStore: () => ({
    activeBranchId: 'b1',
    hasPermission: (p: string) => mockHasPermission(p),
  }),
}));

// Faqat bugungi oraliq — logika hook'i o'zgarmaydi (data-gap qulfi).
vi.mock('../dashboard.api.ts', () => ({
  useTodayRange: () => ({ from: '2026-06-22', to: '2026-06-22' }),
}));

vi.mock('@/features/appointments/appointments.api.ts', () => ({
  useAppointments: () => ({
    data: [{ id: 'a3', status: 'completed', startTime: '2026-06-22T11:00:00.000Z' }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useDoctors: () => ({ data: [{ id: 'd1', name: 'Dr. Karimov' }] }),
}));

vi.mock('@/features/cashier/cashier.api.ts', () => ({
  usePendingVisits: () => ({ data: [] }),
}));

const updateStatus = vi.fn();
vi.mock('@/features/queue/queue.api.ts', () => ({
  useQueueToday: () => ({
    data: [
      {
        id: 'q1',
        queueNumber: 7,
        status: 'waiting',
        patientId: 'p1',
        createdAt: new Date(Date.now() - 22 * 60000).toISOString(),
      },
    ],
  }),
  useCheckInCandidates: () => ({ data: [] }),
  useCreateTicket: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateQueueStatus: () => ({ mutate: updateStatus, isPending: false }),
  useServices: () => ({ data: [] }),
  usePatientsAll: () => ({ data: { data: [] } }),
  useQueuePatientNames: () => new Map(),
  warnIfAppointmentSyncFailed: vi.fn(),
}));

const doctorOptionsBranchCalls: Array<string | undefined> = [];
const confirmMutate = vi.fn();
const declineMutate = vi.fn();
const confirmState: { error: unknown; variables: { id: string } | undefined } = {
  error: null,
  variables: undefined,
};
const bookingRequests: { items: Record<string, unknown>[]; pendingCount: number } = {
  items: [],
  pendingCount: 0,
};
vi.mock('../reception.api.ts', () => ({
  usePatientNames: () => new Map([['p1', 'Jasur Tursunov']]),
  useDoctorOptions: (branchId?: string) => {
    doctorOptionsBranchCalls.push(branchId);
    return {
      data: [
        { id: 'd1', name: 'Dr. Karimov' },
        { id: 'd2', name: 'Dr. Nazarov' },
      ],
    };
  },
  useBookingRequests: () => ({ data: bookingRequests, isLoading: false }),
  useConfirmBookingRequest: () => ({
    mutate: confirmMutate,
    isPending: false,
    error: confirmState.error,
    variables: confirmState.variables,
  }),
  useDeclineBookingRequest: () => ({ mutate: declineMutate, isPending: false }),
}));

afterEach(() => {
  bookingRequests.items = [];
  bookingRequests.pendingCount = 0;
  doctorOptionsBranchCalls.length = 0;
  confirmMutate.mockClear();
  confirmState.error = null;
  confirmState.variables = undefined;
  declineMutate.mockClear();
  updateStatus.mockClear();
  mockHasPermission.mockClear();
  mockHasPermission.mockImplementation(() => true);
});

describe('ReceptionistDashboard', () => {
  it('kutayotgan bemor raqam va vaqt bilan, «Qabulga chaqirish» holatni o‘zgartiradi', async () => {
    const { ReceptionistDashboard } = await import('./ReceptionistDashboard.tsx');
    renderApp(<ReceptionistDashboard />);

    expect(screen.getByText('Jasur Tursunov')).toBeInTheDocument();
    expect(screen.getByText('№ 7')).toBeInTheDocument();
    expect(screen.getByText('22 daqiqa')).toBeInTheDocument();
    expect(screen.getByText('1 qabul tugadi')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Qabulga chaqirish' }));
    expect(updateStatus).toHaveBeenCalledWith({ id: 'q1', status: 'in_progress' });
  });

  it('ruxsat yo‘q rolda amal tugmalari ko‘rinmaydi', async () => {
    mockHasPermission.mockImplementation((p) => p === 'queue.view');
    const { ReceptionistDashboard } = await import('./ReceptionistDashboard.tsx');
    renderApp(<ReceptionistDashboard />);

    expect(screen.queryByText('Bemor yozish')).not.toBeInTheDocument();
    expect(screen.queryByText('Yozilmasdan keldi')).not.toBeInTheDocument();
    expect(screen.queryByText('To‘lov kutmoqda')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Qabulga chaqirish' })).not.toBeInTheDocument();
  });

  const req = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    status: 'pending',
    requestedStart: '2026-06-22T14:00:00.000Z',
    createdAt: '2026-06-22T08:00:00.000Z',
    branchId: 'b1',
    branchName: 'Markaz',
    patientId: 'p1',
    patientName: 'Dilnoza Karimova',
    doctorId: null,
    doctorName: null,
    rescheduleOfAppointmentId: null,
    appointmentId: null,
    declineReason: null,
    ...extra,
  });

  it('UI-T2: Telegram so‘rovlari ro‘yxati, Tasdiqlash chaqiruvi', async () => {
    bookingRequests.items = [req('r1'), req('r2', { patientName: 'Aziza Yusupova' })];
    bookingRequests.pendingCount = 2;
    const { ReceptionistDashboard } = await import('./ReceptionistDashboard.tsx');
    renderApp(<ReceptionistDashboard />);

    expect(screen.getByText('Dilnoza Karimova')).toBeInTheDocument();
    expect(screen.getByText('Aziza Yusupova')).toBeInTheDocument();
    expect(screen.queryByText(/So'rovlar hozircha yo'q/)).not.toBeInTheDocument();
    const confirms = screen.getAllByRole('button', { name: 'Tasdiqlash' });
    expect(confirms).toHaveLength(2);
    fireEvent.click(confirms[0] as HTMLElement);
    expect(confirmMutate).toHaveBeenCalledWith({ id: 'r1' });
  });

  it('FX-59: so‘rov vaqti brauzer mintaqasidan qat‘i nazar Asia/Tashkent (UTC+5) da ko‘rsatiladi', async () => {
    const prevTz = process.env.TZ;
    process.env.TZ = 'America/New_York'; // brauzer klinikadan boshqa mintaqada
    try {
      bookingRequests.items = [req('r1')]; // 14:00Z = 19:00 Toshkent
      bookingRequests.pendingCount = 1;
      const { ReceptionistDashboard } = await import('./ReceptionistDashboard.tsx');
      renderApp(<ReceptionistDashboard />);
      expect(screen.getByText(/22[./]06,? 19:00/)).toBeInTheDocument();
    } finally {
      if (prevTz === undefined) delete process.env.TZ;
      else process.env.TZ = prevTz;
    }
  });

  it('UI-T2: Rad etish sabab so‘raydi; sababsiz yuborilmaydi', async () => {
    bookingRequests.items = [req('r1')];
    bookingRequests.pendingCount = 1;
    const { ReceptionistDashboard } = await import('./ReceptionistDashboard.tsx');
    renderApp(<ReceptionistDashboard />);

    fireEvent.click(screen.getByRole('button', { name: 'Rad etish' }));
    const submit = screen.getByRole('button', { name: 'Rad etishni yuborish' });
    fireEvent.click(submit);
    expect(declineMutate).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Rad etish sababi'), {
      target: { value: 'Shifokor yo‘q' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Rad etishni yuborish' }));
    expect(declineMutate).toHaveBeenCalledWith({ id: 'r1', reason: 'Shifokor yo‘q' });
  });

  it('UI-T2: appointment.create yo‘q rolda tugmalar yashirin (ro‘yxat ko‘rinadi)', async () => {
    bookingRequests.items = [req('r1')];
    bookingRequests.pendingCount = 1;
    mockHasPermission.mockImplementation((p) => p !== 'appointment.create');
    const { ReceptionistDashboard } = await import('./ReceptionistDashboard.tsx');
    renderApp(<ReceptionistDashboard />);

    expect(screen.getByText('Dilnoza Karimova')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tasdiqlash' })).not.toBeInTheDocument();
  });

  it('FX-24: shifokorsiz so‘rovda doktor tanlanadi va doctorId bilan tasdiqlanadi', async () => {
    bookingRequests.items = [req('r1')];
    bookingRequests.pendingCount = 1;
    const { ReceptionistDashboard } = await import('./ReceptionistDashboard.tsx');
    renderApp(<ReceptionistDashboard />);

    const pickBtn = screen.getByRole('button', { name: 'Shu shifokor bilan tasdiqlash' });
    expect(pickBtn).toBeDisabled();
    fireEvent.click(screen.getByPlaceholderText('Boshqa shifokorni tanlang'));
    fireEvent.click(await screen.findByRole('option', { name: 'Dr. Nazarov' }));
    fireEvent.click(screen.getByRole('button', { name: 'Shu shifokor bilan tasdiqlash' }));
    expect(confirmMutate).toHaveBeenCalledWith({ id: 'r1', doctorId: 'd2' });
  });

  it('FX-24: shifokori bor so‘rovda tanlash faqat 409 (band slot) dan keyin chiqadi; expired da chiqmaydi', async () => {
    bookingRequests.items = [req('r1', { doctorId: 'd1', doctorName: 'Dr. Karimov' })];
    bookingRequests.pendingCount = 1;
    const { ReceptionistDashboard } = await import('./ReceptionistDashboard.tsx');
    const view = renderApp(<ReceptionistDashboard />);
    expect(screen.queryByPlaceholderText('Boshqa shifokorni tanlang')).not.toBeInTheDocument();
    view.unmount();

    confirmState.error = new ApiError('conflict.doctor_busy', 'busy', 409);
    confirmState.variables = { id: 'r1' };
    const v2 = renderApp(<ReceptionistDashboard />);
    expect(screen.getByPlaceholderText('Boshqa shifokorni tanlang')).toBeInTheDocument();
    v2.unmount();

    confirmState.error = new ApiError('booking_request.expired', 'expired', 409);
    renderApp(<ReceptionistDashboard />);
    expect(screen.queryByPlaceholderText('Boshqa shifokorni tanlang')).not.toBeInTheDocument();
  });
  it('FX-172: shifokor tanlovi so‘rov filiali bo‘yicha so‘raladi (boshqa filial shifokori taklif qilinmaydi)', async () => {
    bookingRequests.items = [req('r1', { branchId: 'b-other' })]; // doctorId yo'q -> tanlov ko'rinadi
    bookingRequests.pendingCount = 1;
    const { ReceptionistDashboard } = await import('./ReceptionistDashboard.tsx');
    renderApp(<ReceptionistDashboard />);
    expect(screen.getByPlaceholderText('Boshqa shifokorni tanlang')).toBeInTheDocument();
    expect(doctorOptionsBranchCalls).toContain('b-other');
  });
});
