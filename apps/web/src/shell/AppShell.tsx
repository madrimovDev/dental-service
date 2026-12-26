import { AppShell as MantineAppShell } from '@mantine/core';
import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation } from 'react-router-dom';
import { LicenseBanner } from '@/features/license';
import classes from './AppShell.module.css';
import { BottomNav } from './BottomNav';
import { CommandPalette } from './CommandPalette';
import { DesktopUpdateBanner } from './DesktopUpdateBanner';
import { PageLoader } from './PageLoader';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell() {
  const { t } = useTranslation();
  // FX-158: TV navbat ekrani (/queue/board) kiosk rejimi — Topbar/Sidebar yo'q (staff chromi ichida emas).
  const kiosk = useLocation().pathname.startsWith('/queue/board');
  return (
    <MantineAppShell
      layout="alt"
      header={kiosk ? undefined : { height: 'var(--topbar-h)' }}
      navbar={kiosk ? undefined : { width: 'var(--sidebar-w)', breakpoint: 600 }}
      footer={kiosk ? undefined : { height: 'var(--bottomnav-h)' }}
      padding="md"
    >
      <a href="#main-content" className="skip-link">
        {t('shell.skip_to_content')}
      </a>
      <CommandPalette />
      {!kiosk && (
        <MantineAppShell.Header className={classes.header}>
          <Topbar />
        </MantineAppShell.Header>
      )}
      {!kiosk && (
        <MantineAppShell.Navbar className={classes.navbar}>
          <Sidebar />
        </MantineAppShell.Navbar>
      )}
      <MantineAppShell.Main id="main-content">
        {/* Banner'lar header ICHIDA emas (u qat'iy balandlikda — banner Topbar'ni
            qoplab qo'yardi): sarlavha ostida yopishib turadi, kontentni siljitadi. */}
        <div
          style={{
            position: 'sticky',
            top: 'var(--app-shell-header-offset, 0px)',
            zIndex: 10,
            margin:
              'calc(-1 * var(--mantine-spacing-md)) calc(-1 * var(--mantine-spacing-md)) var(--mantine-spacing-md)',
          }}
        >
          <LicenseBanner />
          <DesktopUpdateBanner />
        </div>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </MantineAppShell.Main>
      {!kiosk && (
        <MantineAppShell.Footer className={classes.footer}>
          <BottomNav />
        </MantineAppShell.Footer>
      )}
    </MantineAppShell>
  );
}
