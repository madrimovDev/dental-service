import { Avatar, IconButton } from '@dental/ui';
import { useDisclosure } from '@mantine/hooks';
import { spotlight } from '@mantine/spotlight';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NotificationBell } from '@/features/notifications/components/NotificationBell.tsx';
import { useAuthStore } from '@/stores/auth-store.ts';
import { BranchSwitcher } from './BranchSwitcher';
import { ProfileDialog } from './ProfileDialog';
import { ConnectionIndicator } from './Sidebar';
import classes from './Topbar.module.css';
import { usePageTitle } from './use-page-title.ts';

export function Topbar() {
  const { t } = useTranslation();
  const { user, roleKey, permissions } = useAuthStore();
  const [profileOpened, profile] = useDisclosure(false);
  const titleKey = usePageTitle();
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);

  const name = user?.fullName ?? user?.phone ?? '';
  const roleName = permissions.includes('@owner')
    ? t('nav.role_name.owner')
    : roleKey
      ? t(`nav.role_name.${roleKey}`, { defaultValue: '' })
      : '';

  return (
    <div className={classes.bar}>
      <span className={classes.pageTitle}>{t(titleKey)}</span>

      <button
        type="button"
        className={classes.search}
        onClick={() => spotlight.open()}
        aria-label={t('shell.search_placeholder')}
      >
        <Search />
        <span className={classes.searchInput}>{t('shell.search_placeholder')}</span>
        <span className={classes.kbd}>{isMac ? '⌘K' : 'Ctrl K'}</span>
      </button>

      <span className={classes.phoneOnly}>
        <ConnectionIndicator compact />
        <IconButton bordered label={t('shell.search_placeholder')} onClick={() => spotlight.open()}>
          <Search />
        </IconButton>
      </span>

      <BranchSwitcher />
      <NotificationBell />

      <button
        type="button"
        className={classes.profile}
        onClick={profile.open}
        aria-label={t('layout.profile')}
        title={name}
      >
        <Avatar name={name || '?'} size="md" />
        <span className={`${classes.userName} ${classes.wide}`}>
          <b>{name}</b>
          <span data-testid="sidebar-role">{roleName || user?.phone}</span>
        </span>
      </button>
      <ProfileDialog
        opened={profileOpened}
        onClose={profile.close}
        name={name}
        roleName={roleName}
      />
    </div>
  );
}
