import { Modal } from '@mantine/core';
import type { ReactNode } from 'react';
import classes from './ModalSheet.module.css';

export interface ModalSheetProps {
  opened: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  closeLabel?: string;
  actions?: ReactNode;
  size?: number | string;
  closeOnClickOutside?: boolean;
}

export function ModalSheet({
  opened,
  onClose,
  title,
  children,
  closeLabel,
  actions,
  size = 560,
  closeOnClickOutside = true,
}: ModalSheetProps) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={title}
      size={size}
      radius="lg"
      padding={20}
      centered
      withCloseButton={Boolean(closeLabel)}
      closeButtonProps={{ 'aria-label': closeLabel }}
      closeOnClickOutside={closeOnClickOutside}
      transitionProps={{ duration: 0 }}
      classNames={{ body: classes.body }}
    >
      <div className={classes.main}>{children}</div>
      {actions && <div className={classes.actions}>{actions}</div>}
    </Modal>
  );
}
