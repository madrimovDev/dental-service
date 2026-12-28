import { useTranslation } from 'react-i18next';
import type { ToothDisplay } from '../../clinical.types';
import classes from './Odontogram.module.css';
import { ToothCell } from './ToothCell';

const PERMANENT_QUADRANTS = {
  upper_right: [18, 17, 16, 15, 14, 13, 12, 11],
  upper_left: [21, 22, 23, 24, 25, 26, 27, 28],
  lower_right: [48, 47, 46, 45, 44, 43, 42, 41],
  lower_left: [31, 32, 33, 34, 35, 36, 37, 38],
};

const PRIMARY_QUADRANTS = {
  upper_right: [55, 54, 53, 52, 51],
  upper_left: [61, 62, 63, 64, 65],
  lower_right: [85, 84, 83, 82, 81],
  lower_left: [71, 72, 73, 74, 75],
};

const LEGEND = ['bad', 'plan', 'done', 'gone'] as const;

type Props = {
  /** Tish → katak ko'rinishi (holat + yuzalar); yo'q tish = sog'lom. */
  displays: Map<number, ToothDisplay>;
  /** Davolash rejasida bosqichi bor tishlar. */
  plannedTeeth?: Set<number>;
  /** Kreslo yoni rejimi: kattaroq katak + bosish zonasi ≥ --tap-chair. */
  chairMode?: boolean;
  isPrimaryDentition?: boolean;
  /** Tanlangan tish(lar) — FT-01.3 ko'p tanlash. */
  selectedTeeth: readonly number[];
  /** `additive` — Shift/Ctrl/⌘+bosish yoki uzun bosish: tanlovga qo'shish/olib tashlash. */
  onSelectTooth: (n: number, additive: boolean) => void;
};

export function Odontogram({
  displays,
  plannedTeeth,
  chairMode = false,
  isPrimaryDentition = false,
  selectedTeeth,
  onSelectTooth,
}: Props) {
  const { t } = useTranslation();
  const quadrants = isPrimaryDentition ? PRIMARY_QUADRANTS : PERMANENT_QUADRANTS;

  const rowLabels = (
    <div className={classes.rowLabels} aria-hidden="true">
      <span className={classes.sideRow}>{t('odontogram.row_outer')}</span>
      <span className={classes.chewingRow}>{t('odontogram.row_chewing')}</span>
      <span className={classes.innerRow}>{t('odontogram.row_inner')}</span>
    </div>
  );

  const renderTooth = (n: number) => (
    <ToothCell
      key={n}
      number={n}
      state={displays.get(n)?.state ?? 'healthy'}
      planned={plannedTeeth?.has(n) ?? false}
      selected={selectedTeeth.includes(n)}
      onClick={(e) => onSelectTooth(n, e.shiftKey || e.ctrlKey || e.metaKey)}
      onLongPress={() => onSelectTooth(n, true)}
      chair={chairMode}
    />
  );

  const renderArch = (right: number[], left: number[], arch: 'upper' | 'lower') => (
    <div className={classes.arch} data-arch={arch}>
      {rowLabels}
      {right.map(renderTooth)}
      <div className={classes.midline} />
      {left.map(renderTooth)}
    </div>
  );

  return (
    <div className={classes.scroll} data-chair={chairMode || undefined}>
      <div className={classes.chart}>
        {renderArch(quadrants.upper_right, quadrants.upper_left, 'upper')}
        <div className={classes.jaws} />
        {renderArch(quadrants.lower_right, quadrants.lower_left, 'lower')}
      </div>
    </div>
  );
}

export function ToothLegend() {
  const { t } = useTranslation();
  return (
    <ul className={classes.legend}>
      {LEGEND.map((tone) => (
        <li key={tone} data-tone={tone}>
          {t(`odontogram.legend.${tone}`)}
        </li>
      ))}
    </ul>
  );
}
