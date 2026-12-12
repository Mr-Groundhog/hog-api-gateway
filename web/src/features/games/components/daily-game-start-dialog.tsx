/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
*/

import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/confirm-dialog'

type DailyGameStartDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  loading?: boolean
}

export function DailyGameStartDialog(props: DailyGameStartDialogProps) {
  const { t } = useTranslation()
  return (
    <ConfirmDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('Start today’s game?')}
      desc={t(
        'You can choose only one game each day. Starting this game locks the other game until tomorrow.'
      )}
      confirmText={t('Start game')}
      isLoading={props.loading}
      handleConfirm={props.onConfirm}
    />
  )
}
