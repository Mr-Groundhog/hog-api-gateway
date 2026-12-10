/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { DatePicker } from '@/components/date-picker'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { dateToUnixTimestamp, getEndOfDay, getStartOfDay } from '@/lib/time'

import type {
  AIReviewAdminStatus,
  AIReviewDeleteFilters,
} from '../api-ai-review'
import {
  AI_REVIEW_STATUS_LABELS,
  AI_REVIEW_VERDICT_LABELS,
  aiReviewDeleteSchema,
  type AIReviewDeleteForm,
} from '../lib/ai-review-filters'

type AIReviewConditionalDeleteProps = {
  isDeleting: boolean
  onDelete: (filters: AIReviewDeleteFilters, onSuccess: () => void) => void
}

export function AIReviewConditionalDelete(
  props: AIReviewConditionalDeleteProps
) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const fieldId = useId()
  const form = useForm<AIReviewDeleteForm>({
    resolver: zodResolver(aiReviewDeleteSchema),
    defaultValues: {
      verdict: 'all',
      adminStatus: 'all',
      range: { start: null, end: null },
    },
    mode: 'onChange',
  })

  const handleConfirm = form.handleSubmit((values) => {
    const filters: AIReviewDeleteFilters = {}
    if (values.verdict !== 'all') filters.verdict = values.verdict
    if (values.adminStatus !== 'all') {
      filters.admin_status = Number(values.adminStatus) as AIReviewAdminStatus
    }
    if (values.range.start && values.range.end) {
      filters.start_time = dateToUnixTimestamp(
        getStartOfDay(values.range.start)
      )
      filters.end_time = dateToUnixTimestamp(getEndOfDay(values.range.end))
    }
    props.onDelete(filters, () => setOpen(false))
  })

  return (
    <>
      <Button
        type='button'
        variant='outline'
        ref={triggerRef}
        aria-haspopup='dialog'
        disabled={props.isDeleting}
        onClick={() => {
          form.reset()
          setOpen(true)
        }}
      >
        {t('Delete by condition')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!props.isDeleting) setOpen(nextOpen)
        }}
        title={t('Delete by condition')}
        desc={
          <>
            {t('Select at least one deletion condition.')}{' '}
            {t(
              'Records matching all selected conditions will be permanently deleted.'
            )}
          </>
        }
        destructive
        confirmText={props.isDeleting ? t('Deleting...') : t('Confirm delete')}
        disabled={!form.formState.isValid}
        isLoading={props.isDeleting}
        handleConfirm={handleConfirm}
        finalFocus={triggerRef}
      >
        <FieldSet disabled={props.isDeleting}>
          <FieldGroup className='gap-3'>
            <Field>
              <FieldLabel htmlFor={`${fieldId}-verdict`}>
                {t('Verdict')}
              </FieldLabel>
              <NativeSelect
                id={`${fieldId}-verdict`}
                {...form.register('verdict')}
              >
                <NativeSelectOption value='all'>{t('All')}</NativeSelectOption>
                {Object.entries(AI_REVIEW_VERDICT_LABELS).map(
                  ([value, label]) => (
                    <NativeSelectOption key={value} value={value}>
                      {t(label)}
                    </NativeSelectOption>
                  )
                )}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${fieldId}-status`}>
                {t('Status')}
              </FieldLabel>
              <NativeSelect
                id={`${fieldId}-status`}
                {...form.register('adminStatus')}
              >
                <NativeSelectOption value='all'>{t('All')}</NativeSelectOption>
                {Object.entries(AI_REVIEW_STATUS_LABELS).map(
                  ([value, label]) => (
                    <NativeSelectOption key={value} value={value}>
                      {t(label)}
                    </NativeSelectOption>
                  )
                )}
              </NativeSelect>
            </Field>
            <Controller
              control={form.control}
              name='range'
              render={({ field, fieldState }) => (
                <FieldSet
                  aria-invalid={fieldState.invalid}
                  aria-describedby={
                    fieldState.invalid ? `${fieldId}-range-error` : undefined
                  }
                >
                  <FieldLegend variant='label'>{t('Time range')}</FieldLegend>
                  <FieldGroup className='gap-3 sm:grid sm:grid-cols-2'>
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={`${fieldId}-start`}>
                        {t('Start Time')}
                      </FieldLabel>
                      <DatePicker
                        id={`${fieldId}-start`}
                        className='w-full'
                        selected={field.value.start ?? undefined}
                        onSelect={(date) =>
                          field.onChange({
                            ...field.value,
                            start: date ?? null,
                          })
                        }
                      />
                    </Field>
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={`${fieldId}-end`}>
                        {t('End Time')}
                      </FieldLabel>
                      <DatePicker
                        id={`${fieldId}-end`}
                        className='w-full'
                        selected={field.value.end ?? undefined}
                        onSelect={(date) =>
                          field.onChange({ ...field.value, end: date ?? null })
                        }
                      />
                    </Field>
                  </FieldGroup>
                  {fieldState.error?.message && (
                    <FieldError id={`${fieldId}-range-error`}>
                      {t(fieldState.error.message)}
                    </FieldError>
                  )}
                  {(field.value.start || field.value.end) && (
                    <Button
                      type='button'
                      variant='ghost'
                      className='self-start'
                      onClick={() => field.onChange({ start: null, end: null })}
                    >
                      {t('Clear')}
                    </Button>
                  )}
                </FieldSet>
              )}
            />
          </FieldGroup>
        </FieldSet>
      </ConfirmDialog>
    </>
  )
}
