import { useConfirm } from 'primevue/useconfirm';
import { useI18n } from 'vue-i18n';

type ConfirmationOptions = {
  header: string;
  message: string;
  acceptLabel: string;
  rejectLabel: string;
  danger?: boolean;
};

/** Promise wrapper over the shared ConfirmDialog; closing it any other way counts as rejection. */
export function useConfirmation() {
  const confirm = useConfirm();

  return (options: ConfirmationOptions) =>
    new Promise<boolean>((resolve) => {
      let settled = false;
      const settle = (accepted: boolean) => {
        if (settled) {
          return;
        }

        settled = true;
        resolve(accepted);
      };

      confirm.require({
        header: options.header,
        message: options.message,
        acceptProps: {
          label: options.acceptLabel,
          severity: options.danger ? 'danger' : undefined,
        },
        rejectProps: { label: options.rejectLabel, severity: 'secondary' },
        defaultFocus: 'reject',
        accept: () => settle(true),
        reject: () => settle(false),
        onHide: () => settle(false),
      });
    });
}

/** Shared question before unsaved form changes are thrown away. */
export function useDiscardConfirmation() {
  const { t } = useI18n();
  const confirm = useConfirmation();

  return () =>
    confirm({
      header: t('bookForm.discardTitle'),
      message: t('bookForm.discardMessage'),
      acceptLabel: t('bookForm.discard'),
      rejectLabel: t('bookForm.keepEditing'),
      danger: true,
    });
}
