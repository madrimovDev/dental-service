import { NumberInput, type NumberInputProps } from '@mantine/core';
import { useTranslation } from 'react-i18next';

type Props = Pick<NumberInputProps, 'label' | 'description' | 'styles'> & {
  value: number | '';
  onChange: (value: number | '') => void;
};

export function PriceInput({ value, onChange, ...rest }: Props) {
  const { t } = useTranslation();
  return (
    <NumberInput
      {...rest}
      value={value}
      onChange={(v) => onChange(typeof v === 'number' ? v : '')}
      min={0}
      step={1000}
      thousandSeparator=" "
      suffix={` ${t('common.currency')}`}
    />
  );
}
