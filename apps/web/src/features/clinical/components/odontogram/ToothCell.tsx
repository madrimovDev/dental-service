import type { ToothState } from '@dental/api-client';
import { UnstyledButton } from '@mantine/core';
import { type MouseEvent, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import classes from './ToothCell.module.css';

/**
 * Status → Dental OS token map (DS3 spec §4.2).
 * `token` — CSS custom-property nomi (var() bilan o'raladi).
 * `fill` — yuza/swatch foni qanday chiziladi:
 *   - 'fill'  → to'liq token rangi bilan to'ldiriladi
 *   - 'soft'  → soft (yumshoq) token bilan to'ldiriladi
 *   - 'empty' → --surface-2 fon (sog'lom / yo'q)
 */
type StatusMeta = {
  token: string;
  fill: 'fill' | 'soft' | 'empty';
};

const STATUS: Record<ToothState, StatusMeta> = {
  healthy: { token: '--ink-3', fill: 'empty' },
  caries: { token: '--danger', fill: 'fill' },
  filling: { token: '--info', fill: 'fill' },
  crown: { token: '--warning', fill: 'fill' },
  root_canal: { token: '--primary', fill: 'fill' },
  implant: { token: '--violet', fill: 'fill' },
  missing: { token: '--ink-3', fill: 'empty' },
  to_extract: { token: '--danger', fill: 'fill' },
  temporary: { token: '--warning-soft', fill: 'soft' },
  veneer: { token: '--violet-soft', fill: 'soft' },
};

/** Status swatch foni (ToothPanel palitrasi). */
function statusFill(state: ToothState): string {
  const meta = STATUS[state];
  if (meta.fill === 'empty') return 'var(--surface-2)';
  if (meta.fill === 'soft') return `var(${meta.token})`;
  return `var(${meta.token})`;
}

export { STATUS, statusFill };

export type ToothTone = 'bad' | 'plan' | 'done' | 'gone' | 'none';

const TONE: Record<ToothState, ToothTone> = {
  healthy: 'none',
  caries: 'bad',
  to_extract: 'bad',
  filling: 'done',
  crown: 'done',
  root_canal: 'done',
  implant: 'done',
  veneer: 'done',
  temporary: 'done',
  missing: 'gone',
};

const toothTone = (state: ToothState, planned: boolean): ToothTone =>
  planned && state !== 'missing' ? 'plan' : TONE[state];

type Shape = { width: number; root: string; crown: string; detail: string };

const MOLAR: Shape = {
  width: 42,
  root: 'M5 57C2 42 4 20 9 8 11 3 15 5 15 12 15 26 16 35 21 42 26 35 27 26 27 12 27 5 31 3 33 8 38 20 40 42 37 57Z',
  crown:
    'M5 57C1 66 3 80 8 85 12 89 16 85 21 86 26 85 30 89 34 85 39 80 41 66 37 57 28 52 14 52 5 57Z',
  detail: 'M12 68C14 74 13 78 12 81M21 66V80M30 68C28 74 29 78 30 81',
};
const PREMOLAR: Shape = {
  width: 30,
  root: 'M5 57C4 40 9 18 12 7 13 3 17 3 18 7 21 18 26 40 25 57Z',
  crown:
    'M5 57C1 66 3 78 8 84 11 88 13 84 15 84 17 84 19 88 22 84 27 78 29 66 25 57 19 53 11 53 5 57Z',
  detail: 'M15 68V79',
};
const CANINE: Shape = {
  width: 28,
  root: 'M5 56C4 36 8 14 11 4 12 0 16 0 17 4 20 14 24 36 23 56Z',
  crown: 'M5 56C1 66 3 77 8 82L14 90 20 82C25 77 27 66 23 56 17 52 11 52 5 56Z',
  detail: 'M14 66V80',
};
const INCISOR: Shape = {
  width: 28,
  root: 'M6 57C6 40 9 22 12 11 13 7 15 7 16 11 19 22 22 40 22 57Z',
  crown: 'M6 57C3 66 2 76 3 84 4 88 24 88 25 84 26 76 25 66 22 57 17 53 11 53 6 57Z',
  detail: 'M10 72V82M18 72V82',
};

const CHEWING = new Map<Shape, { outline: string; detail: string }>([
  [
    MOLAR,
    {
      outline:
        'M-13-17C-6-20-3-16 0-16 3-16 6-20 13-17 20-14 18-6 17 0 18 6 20 14 13 17 6 20 3 16 0 16-3 16-6 20-13 17-20 14-18 6-17 0-18-6-20-14-13-17Z',
      detail: 'M-9-8C-5-3 5-3 9-8M-9 8C-5 3 5 3 9 8M0-5V5',
    },
  ],
  [
    PREMOLAR,
    {
      outline: 'M0-16C9-16 13-9 13 0 13 9 9 16 0 16-9 16-13 9-13 0-13-9-9-16 0-16Z',
      detail: 'M-6 0H6M-6-3V3M6-3V3',
    },
  ],
]);

const shapeOf = (number: number): Shape => {
  const digit = number % 10;
  if (digit <= 2) return INCISOR;
  if (digit === 3) return CANINE;
  return number < 50 && digit <= 5 ? PREMOLAR : MOLAR;
};

const LONG_PRESS_MS = 500;

type Props = {
  number: number;
  state: ToothState;
  selected: boolean;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
  /** FT-01.3: uzun bosish (~500ms, planshet) — tishni ko'p tanlovga qo'shish/olish. */
  onLongPress?: () => void;
  /** Davolash rejasida bosqichi bor tish (UI-D3 «Reja»). */
  planned?: boolean;
  /** Kreslo yoni rejimi: bosish zonasi `--tap-chair` (≥60px). */
  chair?: boolean;
};

export function ToothCell({
  number,
  state,
  selected,
  onClick,
  onLongPress,
  planned = false,
  chair = false,
}: Props) {
  const { t } = useTranslation();
  const stateLabel = t(`tooth_chart.states.${state}`);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Uzun bosishdan keyingi brauzer click'i tanlovni qayta almashtirmasin.
  const swallowClick = useRef(false);
  const cancelPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };
  // Unmount'da kutilayotgan uzun bosish taymeri bekor qilinadi.
  useEffect(
    () => () => {
      if (pressTimer.current) clearTimeout(pressTimer.current);
    },
    [],
  );

  const shape = shapeOf(number);
  const chewing = CHEWING.get(shape);
  const lower = [3, 4, 7, 8].includes(Math.floor(number / 10));
  const caption = state !== 'healthy' ? stateLabel : planned ? t('odontogram.planned') : '';
  const flip = lower ? 'translate(0 92) scale(1 -1)' : undefined;
  const side = (
    <g transform={flip}>
      <path className={classes.root} d={shape.root} />
      <path className={classes.crown} d={shape.crown} />
      <path className={classes.detail} d={shape.detail} />
    </g>
  );

  return (
    <UnstyledButton
      type="button"
      onClick={(e) => {
        if (swallowClick.current) {
          swallowClick.current = false;
          return;
        }
        onClick(e);
      }}
      onPointerDown={
        onLongPress
          ? (e) => {
              // Sichqonchada sekin bosish ko'p tanlovni yoqmasin (u yerda Shift/⌘ bor).
              if (e.pointerType === 'mouse') return;
              cancelPress();
              swallowClick.current = false;
              pressTimer.current = setTimeout(() => {
                pressTimer.current = null;
                swallowClick.current = true;
                onLongPress();
              }, LONG_PRESS_MS);
            }
          : undefined
      }
      onPointerUp={onLongPress ? cancelPress : undefined}
      onPointerLeave={onLongPress ? cancelPress : undefined}
      onPointerCancel={onLongPress ? cancelPress : undefined}
      // Uzun bosishda mobil kontekst menyusi ochilmasin.
      onContextMenu={onLongPress ? (e) => e.preventDefault() : undefined}
      className={classes.cell}
      // Holat faqat rang bilan emas — aria-label'da raqam + holat nomi (WCAG 1.4.1)
      aria-label={`${number} — ${stateLabel}`}
      aria-pressed={selected}
      data-selected={selected || undefined}
      data-tone={toothTone(state, planned)}
      data-lower={lower || undefined}
      style={{ flexGrow: shape.width / 30 }}
      data-chair={chair || undefined}
    >
      <span className={classes.fdi}>{number}</span>
      <span className={classes.caption} title={caption || undefined}>
        {caption}
      </span>
      <svg className={classes.outer} viewBox={`0 0 ${shape.width} 92`} aria-hidden="true">
        {side}
      </svg>
      <svg
        className={classes.chewing}
        viewBox={`${-shape.width / 2} -21 ${shape.width} 42`}
        aria-hidden="true"
      >
        {chewing && (
          <>
            <path className={classes.crown} d={chewing.outline} />
            {state !== 'missing' && <path className={classes.detail} d={chewing.detail} />}
          </>
        )}
      </svg>
      <svg
        className={classes.inner}
        viewBox={`0 ${lower ? -2 : 50} ${shape.width} 44`}
        aria-hidden="true"
      >
        {side}
      </svg>
    </UnstyledButton>
  );
}
