import { Menu } from '@mantine/core';
import { Building2, Check, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useBranchSwitch, useWorkspaceBranches } from '@/features/auth';
import { useAuthStore } from '@/stores/auth-store.ts';
import classes from './Topbar.module.css';

export function BranchSwitcher() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { activeTenantId, activeBranchId } = useAuthStore();
  const { data } = useWorkspaceBranches();
  const switchMut = useBranchSwitch();

  const branches = data?.branches ?? [];
  const currentName = branches.find((b) => b.id === activeBranchId)?.name;

  if (branches.length <= 1 || !activeTenantId) {
    const label = t('layout.switch_workspace');
    return (
      <button
        type="button"
        className={classes.branch}
        onClick={() => navigate('/select-workspace')}
        aria-label={label}
        title={label}
      >
        <Building2 />
        {currentName && <span className={classes.wide}>{currentName}</span>}
      </button>
    );
  }

  return (
    <Menu shadow="md" width={220} position="bottom-end">
      <Menu.Target>
        <button
          type="button"
          className={classes.branch}
          disabled={switchMut.isPending}
          aria-label={t('shell.select_branch')}
          title={currentName}
        >
          <Building2 />
          <span className={classes.wide}>{currentName ?? t('shell.select_branch')}</span>
          <ChevronDown className={classes.wide} />
        </button>
      </Menu.Target>
      <Menu.Dropdown>
        {branches.map((b) => (
          <Menu.Item
            key={b.id}
            leftSection={
              activeBranchId === b.id ? <Check size={16} /> : <span style={{ width: 16 }} />
            }
            onClick={() =>
              activeBranchId !== b.id &&
              switchMut.mutate({ tenantId: activeTenantId, branchId: b.id })
            }
          >
            {b.name}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
