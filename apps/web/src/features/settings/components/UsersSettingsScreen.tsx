import { ApiError } from '@dental/api-client';
import { StatusPill, Tag } from '@dental/ui';
import {
  ActionIcon,
  Alert,
  Button,
  Chip,
  Group,
  Modal,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconKey, IconPlus, IconSearch, IconTrash, IconUserCog } from '@tabler/icons-react';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PhoneInput } from '@/components/PhoneInput.tsx';
import { roleLabel } from '@/lib/role-label';
import { useAuthStore } from '@/stores/auth-store.ts';
import {
  useBranches,
  useGrantableRoles,
  useInviteUser,
  useRemoveAssignment,
  useResetPassword,
  useRoles,
  useTenant,
  useUsers,
} from '../settings.api';
import { filterAssignments } from '../settings.mappers';
import { type InviteFormValues, makeInviteSchema } from '../settings.schema';
import type { UsersFilter } from '../settings.types';
import { ConfirmModal } from './ConfirmModal';
import { InviteRoleCards } from './InviteRoleCards';
import { SettingsShell } from './SettingsShell';
import { StaffProfileModal } from './StaffProfileModal';

export function UsersSettingsScreen() {
  const { t } = useTranslation();
  const { hasPermission, permissions, user: currentUser } = useAuthStore();
  const isOwner = permissions.includes('@owner');
  const assignments = useUsers();
  // Rol ro'yxati `role.view` talab qiladi (Branch Manager'da yo'q) — filtr uchun faqat shunda;
  // «Xodim qo'shish» roli esa `user.invite` bilan ishlaydigan tor endpoint'dan (server-side P5 qoidasi).
  const roles = useRoles({ enabled: hasPermission('role.view') });
  const grantable = useGrantableRoles({ enabled: hasPermission('user.invite') });
  const filterRoles = roles.data ?? grantable.data;
  const branches = useBranches();
  const tenant = useTenant();
  const ownerUserId = tenant.data?.ownerUserId;
  const invite = useInviteUser();
  const removeAssignment = useRemoveAssignment();
  const resetPassword = useResetPassword();

  const [opened, { open, close }] = useDisclosure(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [resetResult, setResetResult] = useState<{ phone: string; tempPassword: string } | null>(
    null,
  );
  const [toRemove, setToRemove] = useState<string | null>(null);
  const [toReset, setToReset] = useState<string | null>(null);
  const [profileEdit, setProfileEdit] = useState<{ userId: string; name: string } | null>(null);
  const [filter, setFilter] = useState<UsersFilter>({ search: '', branchId: null, roleId: null });

  const filtered = useMemo(
    () => filterAssignments(assignments.data ?? [], filter),
    [assignments.data, filter],
  );

  const form = useForm<InviteFormValues>({
    initialValues: { phone: '', fullName: '', roleId: '', branchId: '' },
    validate: zod4Resolver(makeInviteSchema(t)),
  });

  const closeAll = () => {
    close();
    setTempPassword(null);
    form.reset();
  };

  const submitInvite = (v: InviteFormValues) =>
    invite.mutate(
      { phone: v.phone, fullName: v.fullName, roleId: v.roleId, branchId: v.branchId || undefined },
      {
        onSuccess: (data) => {
          if (data.pending) {
            // Mavjud foydalanuvchi — a'zolik uning roziligini kutadi (P6 FU-08).
            notifications.show({
              message: t('settings.users.invitePending'),
              color: 'blue',
            });
            closeAll();
          } else if (data.alreadyExists) {
            // Telefon raqami platform bo'yicha unique — mavjud foydalanuvchiga shunchaki
            // yangi rol biriktirildi (yangi user/parol yaratilmadi). Jim yopilish o'rniga
            // aniq xabar — admin "parol qani?" deb chalkashmasin (CLI-158).
            notifications.show({
              title: t('users.already_exists_title'),
              message: t('users.already_exists_message'),
              color: 'blue',
            });
            closeAll();
          } else if (data.tempPassword) {
            setTempPassword(data.tempPassword);
          } else {
            closeAll();
          }
          form.reset();
        },
      },
    );

  const actions = hasPermission('user.invite') ? (
    <Button leftSection={<IconPlus size={18} />} onClick={open}>
      {t('users.invite')}
    </Button>
  ) : undefined;

  return (
    <SettingsShell active="users" actions={actions}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: opened ? 'minmax(0,1fr) minmax(300px,400px)' : 'minmax(0,1fr)',
          gap: 20,
          alignItems: 'start',
        }}
      >
        <Stack gap="lg">
          <Group wrap="wrap">
            <TextInput
              leftSection={<IconSearch size={16} />}
              placeholder={t('settings.users_search')}
              aria-label={t('settings.users_search')}
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.currentTarget.value }))}
              style={{ flex: '1 1 200px' }}
            />
            <Select
              placeholder={t('settings.users_filter_branch')}
              aria-label={t('settings.users_filter_branch')}
              clearable
              data={branches.data?.map((b) => ({ value: b.id, label: b.name })) ?? []}
              value={filter.branchId}
              onChange={(v) => setFilter((f) => ({ ...f, branchId: v }))}
            />
            <Select
              placeholder={t('settings.users_filter_role')}
              aria-label={t('settings.users_filter_role')}
              clearable
              data={
                filterRoles?.map((r) => ({
                  value: r.id,
                  label: roleLabel(
                    r.name,
                    t,
                    'isSystem' in r ? (r.isSystem as boolean) : undefined,
                  ),
                })) ?? []
              }
              value={filter.roleId}
              onChange={(v) => setFilter((f) => ({ ...f, roleId: v }))}
            />
          </Group>

          {assignments.data && assignments.data.length === 0 && (
            <Text c="dimmed">{t('users.empty')}</Text>
          )}
          {filtered.length > 0 && (
            <Table.ScrollContainer minWidth={750}>
              <Table verticalSpacing="md">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t('users.full_name')}</Table.Th>
                    <Table.Th>{t('users.phone')}</Table.Th>
                    <Table.Th>{t('users.role')}</Table.Th>
                    <Table.Th>{t('users.branch')}</Table.Th>
                    <Table.Th>{t('users.status')}</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {filtered.map((a) => (
                    <Table.Tr key={a.assignmentId}>
                      <Table.Td>
                        <Group gap="xs" wrap="nowrap">
                          <Text truncate maw={220}>
                            {a.userFullName ?? '—'}
                          </Text>
                          {a.userId === ownerUserId && <Tag>{t('staffCards.owner')}</Tag>}
                        </Group>
                      </Table.Td>
                      <Table.Td>{a.userPhone}</Table.Td>
                      <Table.Td>{roleLabel(a.roleName, t)}</Table.Td>
                      <Table.Td>{a.branchName ?? t('users.all_branches')}</Table.Td>
                      <Table.Td>
                        {a.pending ? (
                          <StatusPill status="waiting">{t('settings.users.pending')}</StatusPill>
                        ) : (
                          <StatusPill status={a.isActive ? 'confirmed' : 'done'}>
                            {a.isActive ? t('users.active') : t('users.inactive')}
                          </StatusPill>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Group gap="xs" wrap="nowrap" justify="flex-end">
                          {hasPermission('user.manage') && (
                            <ActionIcon
                              variant="subtle"
                              color="gray"
                              onClick={() =>
                                setProfileEdit({
                                  userId: a.userId,
                                  name: a.userFullName ?? a.userPhone,
                                })
                              }
                              title={t('staff.edit_profile')}
                              aria-label={t('staff.edit_profile')}
                            >
                              <IconUserCog size={16} />
                            </ActionIcon>
                          )}
                          {isOwner &&
                            !a.pending &&
                            a.userId !== currentUser?.id &&
                            a.userId !== ownerUserId && (
                              <ActionIcon
                                variant="subtle"
                                color="gray"
                                style={{ color: 'var(--info)' }}
                                onClick={() => setToReset(a.userId)}
                                title={t('users.reset_password')}
                                aria-label={t('users.reset_password')}
                              >
                                <IconKey size={16} />
                              </ActionIcon>
                            )}
                          {hasPermission('user.manage') && a.userId !== ownerUserId && (
                            <ActionIcon
                              variant="subtle"
                              color="red"
                              onClick={() => setToRemove(a.assignmentId)}
                              title={t('staffCards.deactivate')}
                              aria-label={t('staffCards.deactivate')}
                            >
                              <IconTrash size={16} />
                            </ActionIcon>
                          )}
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </Stack>

        {opened && (
          <aside
            aria-label={t('users.invite')}
            style={{
              borderRadius: 'var(--radius-card)',
              border: '2px solid var(--primary)',
              background: 'var(--surface)',
              padding: 20,
              position: 'sticky',
              top: 'calc(var(--app-shell-header-offset, 0px) + 12px)',
              maxHeight:
                'calc(100dvh - var(--app-shell-header-offset, 0px) - var(--app-shell-footer-offset, 0px) - 24px)',
              overflowY: 'auto',
            }}
          >
            <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>{t('users.invite')}</h2>
            {tempPassword ? (
              <Stack gap="md">
                <Alert color="teal" variant="light">
                  <Text fw={600}>{t('users.invited_successfully')}</Text>
                  <Text size="sm">{t('users.temp_password_notice')}</Text>
                  <Text size="sm" fw={600}>
                    {t('staffCards.shownOnce')}
                  </Text>
                  <Text mt="sm" fw={700} ff="var(--font-mono)" size="lg">
                    {tempPassword}
                  </Text>
                </Alert>
                <Button onClick={closeAll} fullWidth>
                  {t('common.cancel')}
                </Button>
              </Stack>
            ) : (
              <form onSubmit={form.onSubmit(submitInvite)}>
                <Stack gap="md">
                  <Group grow align="flex-start">
                    <TextInput
                      label={t('users.full_name')}
                      required
                      {...form.getInputProps('fullName')}
                    />
                    <PhoneInput
                      label={t('users.phone')}
                      required
                      {...form.getInputProps('phone')}
                    />
                  </Group>
                  <InviteRoleCards
                    roles={grantable.data ?? []}
                    value={form.values.roleId}
                    onChange={(id) => form.setFieldValue('roleId', id)}
                    error={typeof form.errors.roleId === 'string' ? form.errors.roleId : undefined}
                  />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                      {t('users.branch')}
                    </div>
                    <Chip.Group
                      multiple={false}
                      value={form.values.branchId ?? ''}
                      onChange={(v) => form.setFieldValue('branchId', v)}
                    >
                      <Group gap="xs">
                        {(branches.data ?? []).map((b) => (
                          <Chip key={b.id} value={b.id} variant="outline">
                            {b.name}
                          </Chip>
                        ))}
                        <Chip value="" variant="outline">
                          {t('users.all_branches')}
                        </Chip>
                      </Group>
                    </Chip.Group>
                    <Text size="xs" c="dimmed" mt={4}>
                      {t('users.branch_hint')}
                    </Text>
                  </div>
                  <Alert color="var(--info)" variant="light">
                    <Text size="sm">{t('users.invite_hint')}</Text>
                  </Alert>
                  <Group justify="flex-end">
                    <Button variant="default" onClick={closeAll}>
                      {t('common.cancel')}
                    </Button>
                    <Button type="submit" loading={invite.isPending}>
                      {t('users.send_invite')}
                    </Button>
                  </Group>
                </Stack>
              </form>
            )}
          </aside>
        )}
      </div>

      {/* Reset password result modal */}
      <Modal
        opened={!!resetResult}
        onClose={() => setResetResult(null)}
        title={t('users.reset_password')}
      >
        {resetResult && (
          <Stack gap="md">
            <Alert color="teal" variant="light">
              <Text fw={600}>{t('users.reset_password_success')}</Text>
              <Text size="sm" mt="xs">
                {resetResult.phone}
              </Text>
              <Text size="sm">{t('users.temp_password_notice')}</Text>
              <Text size="sm">{t('users.reset_must_change_notice')}</Text>
              <Text mt="sm" fw={700} ff="var(--font-mono)" size="lg">
                {resetResult.tempPassword}
              </Text>
            </Alert>
            <Button onClick={() => setResetResult(null)} fullWidth>
              {t('common.cancel')}
            </Button>
          </Stack>
        )}
      </Modal>

      {/* Remove assignment confirm */}
      <ConfirmModal
        opened={!!toRemove}
        onClose={() => setToRemove(null)}
        onConfirm={() => {
          if (toRemove) removeAssignment.mutate(toRemove, { onSuccess: () => setToRemove(null) });
        }}
        message={t('staffCards.confirmDeactivate')}
        loading={removeAssignment.isPending}
      />

      {/* Reset password confirm */}
      <ConfirmModal
        opened={!!toReset}
        onClose={() => setToReset(null)}
        onConfirm={() => {
          if (!toReset) return;
          resetPassword.mutate(toReset, {
            onSuccess: (data) => {
              setToReset(null);
              setResetResult({ phone: data.phone, tempPassword: data.tempPassword });
            },
            onError: (err) => {
              setToReset(null);
              notifications.show({
                title: t('common.error'),
                message: err instanceof ApiError ? err.message : t('settings.reset_failed'),
                color: 'red',
              });
            },
          });
        }}
        message={t('users.reset_password_confirm')}
        confirmColor="var(--info)"
        loading={resetPassword.isPending}
      />

      {/* Staff profile edit */}
      {profileEdit && (
        <StaffProfileModal
          key={profileEdit.userId}
          userId={profileEdit.userId}
          userName={profileEdit.name}
          onClose={() => setProfileEdit(null)}
        />
      )}
    </SettingsShell>
  );
}
