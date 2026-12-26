import {
  createTheme,
  defaultVariantColorsResolver,
  type MantineColorsTuple,
  parseThemeColor,
  type VariantColorsResolver,
} from '@mantine/core';
import modalClasses from './modal.module.css';

// clinik teal 50→900 (tokens.css bilan AYNAN bir xil bo'lishi shart — teal-sync.test.ts guard qiladi)
// Dental OS palette (DS0.1)
export const teal: MantineColorsTuple = [
  '#E4EFF3',
  '#D3E5ED',
  '#BCD8E5',
  '#A2C8DB',
  '#84B6CF',
  '#4A95B5',
  '#0B6A8F',
  '#095878',
  '#084861',
  '#06384C',
];

// danger red — Mantine default red (red-6 ≈ #fa5252) o'rniga token-anchored.
// primaryShade {light:6, dark:4} bo'yicha `color="red"` filled shu shadelarni oladi:
// red[6] = light --danger (tokens.css --red-600), red[4] = dark --danger (--red-400).
// danger-red-sync.test.ts drift'ni guard qiladi.
// Dental OS palette (DS0.1)
export const red: MantineColorsTuple = [
  '#FDE2E5',
  '#FBCCD2',
  '#FDB8C1',
  '#FFA6B2',
  '#FF94A3',
  '#E0566A',
  '#C4203A',
  '#9A1C33',
  '#7C1629',
  '#5A101E',
];

const dark: MantineColorsTuple = [
  '#E8F0F3',
  '#C9D7DE',
  '#A5B8C1',
  '#6B8592',
  '#2A3E47',
  '#24353D',
  '#1B2C34',
  '#142229',
  '#101C22',
  '#0C161B',
];

const filledText: Record<string, string> = {
  teal: 'var(--text-on-primary)',
  red: 'var(--text-on-danger)',
};

const variantColorResolver: VariantColorsResolver = (input) => {
  const resolved = defaultVariantColorsResolver(input);
  const { color } = parseThemeColor({
    color: input.color || input.theme.primaryColor,
    theme: input.theme,
  });
  const text = filledText[color];
  return input.variant === 'filled' && text ? { ...resolved, color: text } : resolved;
};

const tapInput = { styles: { input: { minHeight: 'var(--tap-min)' } } };

export const mantineTheme = createTheme({
  primaryColor: 'teal',
  primaryShade: { light: 6, dark: 4 },
  colors: { teal, red, dark },
  variantColorResolver,
  fontFamily: 'var(--font-sans)',
  fontFamilyMonospace: 'var(--font-mono)',
  headings: { fontFamily: 'var(--font-sans)', fontWeight: '600' },
  // UI-0 1.1: asosiy matn 15px (md), eng kichik 13px (xs/sm) — tokens.css bilan mos.
  fontSizes: {
    xs: 'var(--text-xs)',
    sm: 'var(--text-sm)',
    md: 'var(--text-base)',
    lg: 'var(--text-lg)',
    xl: 'var(--text-xl)',
  },
  components: {
    // bosish zonasi >= 44px (--tap-min)
    Button: { styles: { root: { minHeight: 'var(--tap-min)' } } },
    ActionIcon: { styles: { root: { minHeight: 'var(--tap-min)', minWidth: 'var(--tap-min)' } } },
    TextInput: tapInput,
    PasswordInput: tapInput,
    NumberInput: tapInput,
    Select: tapInput,
    MultiSelect: tapInput,
    Autocomplete: tapInput,
    TagsInput: tapInput,
    FileInput: tapInput,
    DateInput: tapInput,
    DatePickerInput: tapInput,
    TimeInput: tapInput,
    Checkbox: { defaultProps: { radius: 'xs', iconColor: 'var(--text-on-primary)' } },
    Radio: { defaultProps: { iconColor: 'var(--text-on-primary)' } },
    Modal: { defaultProps: { radius: 'lg' }, classNames: modalClasses },
    Indicator: {
      vars: () => ({ root: { '--indicator-text-color': 'var(--text-on-danger)' } }),
    },
    Pagination: {
      vars: () => ({ root: { '--pagination-active-color': 'var(--text-on-primary)' } }),
    },
  },
  defaultRadius: 'md',
  // Mantine radius shkalasi → token var'lar (drift yo'q).
  radius: {
    xs: 'var(--radius-xs)',
    sm: 'var(--radius-sm)',
    md: 'var(--radius)',
    lg: 'var(--radius-lg)',
    xl: 'var(--radius-xl)',
  },
  shadows: {
    xs: 'var(--shadow-sm)',
    sm: 'var(--shadow-sm)',
    md: 'var(--shadow)',
    lg: 'var(--shadow-lg)',
    xl: 'var(--shadow-lg)',
  },
});
