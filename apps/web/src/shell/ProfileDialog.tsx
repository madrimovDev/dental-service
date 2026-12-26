import { logout as apiLogout } from '@dental/api-client';
import { Avatar, ModalSheet } from '@dental/ui';
import { Button, SegmentedControl, useMantineColorScheme } from '@mantine/core';
import { ChevronRight, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth-store.ts';
import classes from './Topbar.module.css';

export function ProfileDialog({
  opened,
  onClose,
  name,
  roleName,
}: {
  opened: boolean;
  onClose: () => void;
  name: string;
  roleName: string;
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const { refreshToken, clear } = useAuthStore();

  const logout = async () => {
    if (refreshToken) {
      try {
        await apiLogout({ refreshToken });
      } catch {
        /* silent */
      }
    }
    clear();
    navigate('/login');
  };

  return (
    <ModalSheet
      opened={opened}
      onClose={onClose}
      title={t('layout.profile')}
      closeLabel={t('common.close')}
      size={420}
      actions={
        <Button
          variant="default"
          leftSection={<LogOut size={18} />}
          onClick={logout}
          data-testid="sidebar-logout"
        >
          {t('layout.logout')}
        </Button>
      }
    >
      <Link to="/profile" className={classes.profileLink} onClick={onClose}>
        <Avatar name={name} size="lg" />
        <span className={classes.userName}>
          <b>{name}</b>
          <span>{roleName}</span>
        </span>
        <ChevronRight />
      </Link>
      <SegmentedControl
        fullWidth
        aria-label={t('shell.theme')}
        value={colorScheme === 'dark' ? 'dark' : 'light'}
        onChange={(v) => setColorScheme(v as 'light' | 'dark')}
        data={[
          { value: 'light', label: t('shell.theme_light') },
          { value: 'dark', label: t('shell.theme_dark') },
        ]}
      />
      <SegmentedControl
        fullWidth
        aria-label={t('shell.language')}
        value={i18n.language === 'ru' ? 'ru' : 'uz'}
        onChange={(v) => i18n.changeLanguage(v)}
        data={[
          { value: 'uz', label: t('shell.lang_uz') },
          { value: 'ru', label: t('shell.lang_ru') },
        ]}
      />
    </ModalSheet>
  );
}
