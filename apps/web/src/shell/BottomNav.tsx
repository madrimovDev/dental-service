import { Popover } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import classes from './BottomNav.module.css';
import { bottomNavModel, isActivePath } from './nav-config';
import { NavItemLink, useSidebarModel } from './Sidebar';

export function BottomNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [opened, { toggle, close }] = useDisclosure(false);
  const { main, more } = bottomNavModel(useSidebarModel(), pathname);
  const allPaths = [...main, ...more].map((i) => i.path);

  return (
    <nav className={classes.bar} aria-label={t('shell.main_menu')}>
      {main.map((item) => (
        <NavItemLink
          key={item.key}
          item={item}
          active={isActivePath(pathname, item.path, allPaths)}
          className={classes.item}
          onClick={close}
        />
      ))}
      {more.length > 0 && (
        <Popover
          opened={opened}
          onChange={(o) => !o && close()}
          position="top-end"
          offset={12}
          trapFocus
          returnFocus
        >
          <Popover.Target>
            <button type="button" className={classes.item} onClick={toggle}>
              <Menu />
              <span>{t('shell.more')}</span>
            </button>
          </Popover.Target>
          <Popover.Dropdown className={classes.rest}>
            {more.map((item) => (
              <NavItemLink
                key={item.key}
                item={item}
                active={false}
                className={classes.item}
                onClick={close}
              />
            ))}
          </Popover.Dropdown>
        </Popover>
      )}
    </nav>
  );
}
