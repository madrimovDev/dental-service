import { ConnectionStatus, type ConnectionStatusKind } from '@dental/ui';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { BookingRequestNavBadge } from '@/features/dashboard/components/BookingRequestNavBadge.tsx';
import { RecallNavBadge } from '@/features/recalls/components/RecallNavBadge.tsx';
import { useVertical } from '@/features/settings/settings.api.ts';
import { useAuthStore } from '@/stores/auth-store.ts';
import { isActivePath, type NavItem, type SidebarModel, sidebarModel } from './nav-config';
import classes from './Sidebar.module.css';
import { useConnectionKind } from './use-connection-status';
import { useLicensedModules } from './use-licensed-modules';

const CONNECTION_KINDS: readonly ConnectionStatusKind[] = ['lan', 'offline', 'cloud', 'noserver'];

export function ConnectionIndicator({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const kind = useConnectionKind();
  if (!kind || !CONNECTION_KINDS.includes(kind)) return null;
  const title = t(`connection.${kind}.title`);
  if (compact) {
    return (
      <span
        className={classes.connDot}
        data-status={kind}
        role="status"
        aria-label={title}
        title={title}
      />
    );
  }
  return (
    <ConnectionStatus
      status={kind}
      title={title}
      description={t(`connection.${kind}.description`)}
    />
  );
}

export function useSidebarModel(): SidebarModel {
  const { hasPermission, permissions, roleKey } = useAuthStore();
  const vertical = useVertical();
  const modules = useLicensedModules();
  return sidebarModel({
    roleKey: roleKey ?? null,
    has: hasPermission,
    vertical,
    isOwner: permissions.includes('@owner'),
    modules,
  });
}

export function NavItemLink({
  item,
  active,
  className,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  className?: string;
  onClick?: () => void;
}) {
  const { t } = useTranslation();
  const Icon = item.icon;
  const label = t(item.labelKey);
  return (
    <Link
      to={item.path}
      className={className}
      data-active={active}
      aria-current={active ? 'page' : undefined}
      title={label}
      onClick={onClick}
    >
      <Icon />
      <span className={classes.label}>{label}</span>
      {item.key === 'home' && <BookingRequestNavBadge />}
      {item.key === 'recalls' && <RecallNavBadge />}
    </Link>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { groups, footer, layout } = useSidebarModel();
  const allPaths = [...groups.flatMap((g) => g.items), ...footer]
    .filter((i) => !i.disabled)
    .map((i) => i.path);

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    if (item.disabled) {
      return (
        <span
          key={item.key}
          className={classes.item}
          aria-disabled="true"
          title={t('shell.coming_soon')}
        >
          <Icon />
          <span className={classes.label}>{t(item.labelKey)}</span>
          <span className={classes.soon}>{t('shell.coming_soon')}</span>
        </span>
      );
    }
    return (
      <NavItemLink
        key={item.key}
        item={item}
        active={isActivePath(pathname, item.path, allPaths)}
        className={classes.item}
      />
    );
  };

  return (
    <nav className={classes.root} aria-label={t('shell.main_menu')}>
      <div className={classes.brand}>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M8 3C5 3 4 5.5 4 8c0 3 1.5 4.5 2 7.5S7 21 8.5 21s1.5-6 3.5-6 2 6 3.5 6 2-2.5 2.5-5.5S20 11 20 8c0-2.5-1-5-4-5-2 0-2.5 1-4 1S10 3 8 3z" />
        </svg>
        <b data-testid="sidebar-clinic-name">{t('app.name')}</b>
      </div>
      <div className={classes.scroll}>
        {groups.map((g) => (
          <div key={g.labelKey} className={classes.group}>
            {!layout && <div className={classes.groupLabel}>{t(g.labelKey)}</div>}
            {g.items.map(renderItem)}
          </div>
        ))}
      </div>
      <div className={classes.footer}>
        {footer.map(renderItem)}
        <div className={classes.connWide}>
          <ConnectionIndicator />
        </div>
        <div className={classes.connNarrow}>
          <ConnectionIndicator compact />
        </div>
      </div>
    </nav>
  );
}
