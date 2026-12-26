import { hasFeature, type Vertical, type VerticalFeature } from '@dental/core';
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  Calendar,
  CalendarClock,
  Coins,
  FileText,
  FlaskConical,
  Home,
  LineChart,
  ListChecks,
  type LucideIcon,
  Package,
  PhoneCall,
  Pill,
  Receipt,
  ScrollText,
  Settings,
  Shield,
  Stethoscope,
  Tag,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { isModuleLicensed, type LicensedModules, moduleForPath } from './license-modules';

export type NavItem = {
  key: string;
  labelKey: string;
  icon: LucideIcon;
  path: string;
  /** LIVE element — auth hasPermission bilan filtrlanadi. FUTURE element'da bo'lmaydi. */
  permission?: string | string[];
  /** Vertical feature gate — tenant vertical bu feature'ni yoqmasa, element butunlay tushadi. */
  feature?: VerticalFeature;
  /** FUTURE element (R3/R4) — hammaga ko'rinadi, bosib bo'lmaydi. */
  disabled?: true;
};
export type NavGroup = { labelKey: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'nav.group.asosiy',
    items: [
      { key: 'home', labelKey: 'nav.dashboard', icon: Home, path: '/' },
      {
        key: 'appointments',
        labelKey: 'nav.appointments',
        icon: Calendar,
        path: '/appointments',
        permission: 'appointment.view',
      },
      {
        key: 'queue',
        labelKey: 'nav.queue',
        icon: ListChecks,
        path: '/queue',
        permission: 'queue.view',
      },
      {
        key: 'patients',
        labelKey: 'nav.patients',
        icon: Users,
        path: '/patients',
        permission: 'patient.view',
      },
      {
        key: 'cashier',
        labelKey: 'nav.cashier',
        icon: Wallet,
        path: '/cashier',
        permission: 'cashier.view',
      },
    ],
  },
  {
    labelKey: 'nav.group.klinika',
    items: [
      {
        key: 'plans',
        labelKey: 'nav.plans',
        icon: FileText,
        path: '/plans',
        permission: 'medical_record.view',
      },
      {
        key: 'lab',
        labelKey: 'nav.lab',
        icon: FlaskConical,
        path: '/lab',
        feature: 'labOrders',
        permission: 'lab_order.view',
      },
      { key: 'rx', labelKey: 'nav.rx', icon: Pill, path: '/rx', permission: 'prescription.view' },
      {
        key: 'schedule',
        labelKey: 'nav.schedule',
        icon: CalendarClock,
        path: '/schedule',
        permission: 'schedule.view',
      },
      {
        key: 'recalls',
        labelKey: 'nav.recalls',
        icon: PhoneCall,
        path: '/recalls',
        permission: 'recall.view',
      },
    ],
  },
  {
    labelKey: 'nav.group.boshqaruv',
    items: [
      {
        key: 'reports',
        labelKey: 'nav.reports',
        icon: LineChart,
        path: '/reports',
        permission: 'report.view',
      },
      {
        key: 'services',
        labelKey: 'nav.services',
        icon: Stethoscope,
        path: '/settings/services',
        permission: 'service.view',
      },
      {
        key: 'service-categories',
        labelKey: 'nav.service_categories',
        icon: Tag,
        path: '/settings/service-categories',
        permission: 'service.view',
      },
      {
        key: 'users',
        labelKey: 'nav.users',
        icon: Users,
        path: '/settings/users',
        permission: 'user.view',
      },
      {
        key: 'stock',
        labelKey: 'nav.stock',
        icon: Package,
        path: '/stock',
        permission: 'stock.view',
      },
      {
        key: 'expenses',
        labelKey: 'nav.expenses',
        icon: Receipt,
        path: '/expenses',
        permission: 'expense.view',
      },
      {
        key: 'payroll',
        labelKey: 'nav.payroll',
        icon: Coins,
        path: '/payroll',
        permission: 'payroll.view',
      },
      {
        key: 'branches',
        labelKey: 'nav.branches',
        icon: Building2,
        path: '/settings/branches',
        permission: 'branch.view',
      },
      {
        key: 'roles',
        labelKey: 'nav.roles',
        icon: Shield,
        path: '/settings/roles',
        permission: 'role.view',
      },
      {
        key: 'audit',
        labelKey: 'nav.audit',
        icon: ScrollText,
        path: '/audit',
        permission: 'audit_log.view',
      },
      {
        key: 'settings',
        labelKey: 'nav.tenant_settings',
        icon: Settings,
        path: '/settings/tenant',
        permission: 'tenant_settings.view',
      },
      { key: 'kpi', labelKey: 'nav.kpi', icon: BarChart3, path: '/dashboard' },
      {
        key: 'transactions',
        labelKey: 'nav.transactions',
        icon: ArrowLeftRight,
        path: '/transactions',
        permission: 'cashier.view',
      },
      {
        key: 'patient-new',
        labelKey: 'nav.patient_new',
        icon: UserPlus,
        path: '/patients/new',
        permission: 'patient.create',
      },
    ],
  },
];

/**
 * Element ko'rinadimi: vertical feature yoqmasa → tushadi (disabled bo'lsa ham);
 * FUTURE (disabled) → faqat owner (hali realizatsiya qilinmagan, boshqa rollarda
 * butunlay yashiriladi); LIVE → permissionsiz yoki hasPermission.
 */
/**
 * Bitta element ko'rinadimi. Eksport qilingan — FUTURE (disabled) qoidasi qaysi
 * element hozir qulfdan chiqarilganidan qat'i nazar test bilan qulflanadi
 * (CLI-161; `4ce4b07` barcha FUTURE elementlarni LIVE qilgach real element
 * ustidagi test eskirib qolgan edi).
 */
export function isVisible(
  item: NavItem,
  has: (p: string) => boolean,
  vertical: Vertical,
  isOwner: boolean,
  modules?: LicensedModules,
): boolean {
  if (item.feature && !hasFeature(vertical, item.feature)) return false;
  // FX-127: desktop tarifida yo'q modul — ruxsat bo'lsa ham ko'rinmaydi (API 403 MODULE_DISABLED).
  if (!isModuleLicensed(moduleForPath(item.path), modules)) return false;
  if (item.disabled) return isOwner;
  if (!item.permission) return true;
  const perms = Array.isArray(item.permission) ? item.permission : [item.permission];
  return perms.some((p) => has(p));
}

/**
 * Ruxsat + vertical bo'yicha filtrlangan guruhlar; bo'sh guruh tushiriladi.
 * `isOwner` — FUTURE (disabled) elementlar faqat owner uchun ko'rsatiladi.
 */
/** nav-config'da bo'lmagan, lekin Topbar sarlavhasiga muhtoj yo'llar (sidebar'ga qo'shilmaydi). */
export const EXTRA_TITLE_KEYS: Record<string, string> = {
  '/settings/notify': 'settings.nav_notify',
  '/settings/integrations': 'settings.nav_integrations',
  '/profile': 'profile.title',
};

export function visibleGroups(
  has: (p: string) => boolean,
  vertical: Vertical = 'dental',
  isOwner = false,
  modules?: LicensedModules,
): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => isVisible(i, has, vertical, isOwner, modules)),
  })).filter((g) => g.items.length > 0);
}

// ---------------------------------------------------------------------------
// Rolga moslashuvchi menyu (UI-0 1.5)
// ---------------------------------------------------------------------------

/** Menyu maketi — `roleKey` (roles.template_key) yoki owner'dan aniqlanadi. */
export type RoleLayoutKind =
  | 'registrator'
  | 'shifokor'
  | 'hamshira'
  | 'rahbar'
  | 'buxgalter'
  | 'texnik';

/** templateKey → maket. Ro'yxatda yo'q (custom rol, no-context) → permission-filter fallback. */
const LAYOUT_BY_ROLE_KEY: Record<string, RoleLayoutKind> = {
  receptionist: 'registrator',
  doctor: 'shifokor',
  doctor_assistant: 'shifokor',
  nurse: 'hamshira',
  tenant_admin: 'rahbar',
  branch_manager: 'rahbar',
  accountant: 'buxgalter',
  technician: 'texnik',
};

export function layoutForRole(roleKey: string | null, isOwner: boolean): RoleLayoutKind | null {
  if (isOwner) return 'rahbar';
  return roleKey ? (LAYOUT_BY_ROLE_KEY[roleKey] ?? null) : null;
}

/** Maket bandi — katalog (`NAV_GROUPS`) elementiga havola, ixtiyoriy qisqa yorliq bilan. */
type LayoutEntry = { key: string; labelKey?: string };
type LayoutGroup = { labelKey: string; entries: LayoutEntry[] };
type RoleLayout = { groups: LayoutGroup[]; footer: LayoutEntry[] };

const baseEntries = (homeLabelKey: string): LayoutEntry[] => [
  { key: 'home', labelKey: homeLabelKey },
  { key: 'appointments' },
  { key: 'patients', labelKey: 'nav.role.patients' },
];
const LAB: LayoutEntry = { key: 'lab', labelKey: 'nav.role.lab' };
const QUEUE: LayoutEntry = { key: 'queue', labelKey: 'nav.role.queue' };
const PAYROLL: LayoutEntry = { key: 'payroll', labelKey: 'nav.role.payroll' };

// task:fe-bugun
export const ROLE_LAYOUTS: Record<RoleLayoutKind, RoleLayout> = {
  registrator: {
    groups: [
      {
        labelKey: 'nav.role_group.general',
        entries: [...baseEntries('nav.role.today'), { key: 'cashier' }],
      },
      {
        labelKey: 'nav.group.klinika',
        entries: [QUEUE, { key: 'recalls', labelKey: 'nav.role.recalls' }],
      },
    ],
    footer: [],
  },
  shifokor: {
    groups: [
      {
        labelKey: 'nav.role_group.general',
        entries: [
          ...baseEntries('nav.role.my_day'),
          { key: 'plans', labelKey: 'nav.role.plans' },
          { key: 'rx' },
        ],
      },
      { labelKey: 'nav.group.klinika', entries: [LAB, { key: 'stock' }, QUEUE] },
    ],
    footer: [],
  },
  hamshira: {
    groups: [
      { labelKey: 'nav.role_group.general', entries: baseEntries('nav.role.preparation') },
      { labelKey: 'nav.group.klinika', entries: [LAB, { key: 'stock' }, QUEUE] },
    ],
    footer: [],
  },
  rahbar: {
    groups: [
      {
        labelKey: 'nav.role_group.general',
        entries: [...baseEntries('nav.role.overview'), { key: 'cashier' }],
      },
      {
        labelKey: 'nav.group.boshqaruv',
        entries: [
          LAB,
          { key: 'stock' },
          { key: 'expenses' },
          { key: 'users', labelKey: 'nav.role.staff' },
          { key: 'reports' },
          PAYROLL,
        ],
      },
    ],
    // Sozlamalar faqat rahbarda — menyu pastida
    footer: [{ key: 'settings' }],
  },
  buxgalter: {
    groups: [
      {
        labelKey: 'nav.role_group.general',
        entries: [
          { key: 'home', labelKey: 'nav.role.money' },
          { key: 'transactions', labelKey: 'nav.role.payments' },
          { key: 'expenses' },
          PAYROLL,
          { key: 'reports' },
          { key: 'patients', labelKey: 'nav.role.patients' },
        ],
      },
    ],
    footer: [],
  },
  texnik: {
    groups: [
      {
        labelKey: 'nav.role_group.laboratory',
        entries: [{ key: 'lab', labelKey: 'nav.role.lab_orders' }],
      },
    ],
    footer: [],
  },
};

const CATALOGUE: Map<string, NavItem> = new Map(
  NAV_GROUPS.flatMap((g) => g.items).map((i) => [i.key, i]),
);

function resolveEntries(
  entries: LayoutEntry[],
  has: (p: string) => boolean,
  vertical: Vertical,
  isOwner: boolean,
  modules?: LicensedModules,
): NavItem[] {
  const out: NavItem[] = [];
  for (const e of entries) {
    const base = CATALOGUE.get(e.key);
    if (!base || !isVisible(base, has, vertical, isOwner, modules)) continue;
    out.push(e.labelKey ? { ...base, labelKey: e.labelKey } : base);
  }
  return out;
}

export type SidebarModel = {
  /** Asosiy guruhlar (bo'sh guruh tushirilgan). */
  groups: NavGroup[];
  /** Menyu pastidagi elementlar (rahbar: Sozlamalar). */
  footer: NavItem[];
  layout: RoleLayoutKind | null;
};

/**
 * Sidebar modeli. Maket rolga bog'liq, lekin har band baribir permission/vertical bilan
 * filtrlanadi. Maket yo'q (custom rol, no-context) yoki maketdan hech narsa
 * qolmasa → mavjud 3-guruh permission-filter (menyu hech qachon bo'sh qolmaydi).
 */
export function sidebarModel(input: {
  roleKey: string | null;
  has: (p: string) => boolean;
  vertical?: Vertical;
  isOwner?: boolean;
  /** FX-127: desktop tarif modullari; `null`/yo'q = cheklovsiz. */
  modules?: LicensedModules;
}): SidebarModel {
  const { roleKey, has, vertical = 'dental', isOwner = false, modules } = input;
  const layout = layoutForRole(roleKey, isOwner);
  if (layout) {
    const def = ROLE_LAYOUTS[layout];
    const groups = def.groups
      .map((g) => ({
        labelKey: g.labelKey,
        items: resolveEntries(g.entries, has, vertical, isOwner, modules),
      }))
      .filter((g) => g.items.length > 0);
    if (groups.length > 0) {
      return {
        groups,
        footer: resolveEntries(def.footer, has, vertical, isOwner, modules),
        layout,
      };
    }
  }
  return { groups: visibleGroups(has, vertical, isOwner, modules), footer: [], layout: null };
}

export function isActivePath(pathname: string, path: string, allPaths: string[]): boolean {
  if (path === '/') return pathname === '/';
  if (pathname === path) return true;
  // Boshqa nav element shu yo'lni aniq egasi bo'lsa (masalan /patients/new), parent (/patients) yonmaydi
  if (allPaths.some((p) => p !== path && pathname === p)) return false;
  return pathname.startsWith(`${path}/`);
}

export function bottomNavModel(
  model: SidebarModel,
  pathname: string,
): { main: NavItem[]; more: NavItem[] } {
  const items = [...model.groups.flatMap((g) => g.items), ...model.footer].filter(
    (i) => !i.disabled,
  );
  if (items.length <= 5) return { main: items, more: [] };
  const paths = items.map((i) => i.path);
  const hidden = items.slice(4).find((i) => isActivePath(pathname, i.path, paths));
  const main = hidden ? [...items.slice(0, 3), hidden] : items.slice(0, 4);
  return { main, more: items.filter((i) => !main.includes(i)) };
}

/**
 * ⌘K uchun: rolga qaramasdan BARCHA ruxsatli sahifalar (katalog superseti). Menyuda
 * ko'rinmaydigan ruxsatli sahifa (masalan registratorda Sozlamalar) shu yerdan topiladi.
 */
export function paletteNavItems(
  has: (p: string) => boolean,
  vertical: Vertical = 'dental',
  isOwner = false,
  modules?: LicensedModules,
): NavItem[] {
  return visibleGroups(has, vertical, isOwner, modules)
    .flatMap((g) => g.items)
    .filter((i) => !i.disabled);
}
