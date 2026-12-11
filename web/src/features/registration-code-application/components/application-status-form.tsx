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
import { useMutation } from '@tanstack/react-query'
import { Check, Loader2, Search, X } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { lookupRegistrationApplication } from '../api'
import { registrationApplicationLookupSchema } from '../lib/validation'

export function ApplicationStatusForm(props: { initialLookupCode: string }) {
  const { t } = useTranslation()
  const form = useForm({
    resolver: zodResolver(registrationApplicationLookupSchema(t)),
    defaultValues: { lookupCode: props.initialLookupCode },
  })
  const lookup = useMutation({
    mutationFn: lookupRegistrationApplication,
    gcTime: 0,
    meta: { errorToast: false },
  })
  const status = lookup.data?.status
  const statusLabel = {
    pending: t('Under review'),
    approved: t('Approved'),
    rejected: t('Rejected'),
  }
  let Icon = null
  if (status === 'pending') Icon = Loader2
  if (status === 'approved') Icon = Check
  if (status === 'rejected') Icon = X

  return (
    <>
      <h2 className='registration-application-form-title'>
        {t('Check application status')}
      </h2>
      <p className='registration-application-form-description'>
        {t(
          'Enter the private lookup code you received after submitting your application.'
        )}
      </p>
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(({ lookupCode }) =>
            lookup.mutate(lookupCode)
          )}
        >
          <FieldGroup className='gap-4'>
            <FormField
              control={form.control}
              name='lookupCode'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Lookup code')}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      autoComplete='off'
                      autoCapitalize='characters'
                      spellCheck={false}
                      className='font-mono'
                      required
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type='submit'
              className='registration-application-submit'
              disabled={lookup.isPending}
            >
              {t('Check status')}
              {lookup.isPending ? (
                <Loader2
                  aria-hidden='true'
                  className='motion-safe:animate-spin'
                />
              ) : (
                <Search aria-hidden='true' />
              )}
            </Button>
          </FieldGroup>
        </form>
      </Form>
      {status && Icon && (
        <div className='registration-application-status' role='status'>
          <span>{t('Review status')}</span>
          <Badge data-status={status}>
            <Icon aria-hidden='true' />
            {statusLabel[status]}
          </Badge>
        </div>
      )}
      {lookup.isError && (
        <Alert
          role='status'
          className='registration-application-review-tip mt-3'
        >
          <AlertDescription>
            {getServerErrorMessage(
              lookup.error,
              t('Failed to check application status')
            )}
          </AlertDescription>
        </Alert>
      )}
    </>
  )
}
