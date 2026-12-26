import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../test-utils';
import { Topbar } from './Topbar';

vi.mock('@/stores/auth-store.ts', () => ({
  useAuthStore: () => ({
    user: { fullName: 'Firdavs Tursunov', phone: '+998901234567' },
    permissions: ['@owner'],
    roleKey: null,
    activeTenantId: 'tenant1',
    activeBranchId: 'b1',
    refreshToken: 'r',
    clear: vi.fn(),
  }),
}));
vi.mock('@/features/license', () => ({ useLicenseStatus: () => ({ data: undefined }) }));
vi.mock('@/features/auth', () => ({
  useWorkspaceBranches: () => ({ data: null }),
  useBranchSwitch: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/features/notifications/notifications.api.ts', () => ({
  useNotifications: () => ({ data: { data: [], unreadCount: 0 }, isLoading: false }),
  useMarkRead: () => ({ mutate: vi.fn(), isPending: false }),
  useMarkAllRead: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe('Topbar', () => {
  it("qidiruv va filial tugmalari ko'rsatiladi", () => {
    renderApp(<Topbar />);
    // Qidiruv endi ⌘K palette'ni ochuvchi tugma (placeholder input emas)
    expect(screen.getByText(/Bemor, yozuv/)).toBeInTheDocument();
    expect(screen.getByLabelText("Workspace o'zgartirish")).toBeInTheDocument();
  });

  it('bildirishnoma tugmasi (aria-label) bor', () => {
    renderApp(<Topbar />);
    expect(screen.getByLabelText('Bildirishnomalar')).toBeInTheDocument();
  });

  it("foydalanuvchi ismi va roli ko'rinadi, profil oynasida chiqish tugmasi bor", async () => {
    renderApp(<Topbar />);
    expect(screen.getByText('Firdavs Tursunov')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar-role').textContent).toBe('Klinika egasi');
    fireEvent.click(screen.getByRole('button', { name: 'Profil' }));
    expect(await screen.findByTestId('sidebar-logout')).toBeInTheDocument();
  });
});
