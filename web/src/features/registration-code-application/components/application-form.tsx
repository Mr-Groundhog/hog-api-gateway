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
import { ArrowRight, Check, Loader2 } from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { Turnstile } from '@/components/turnstile'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldDescription, FieldGroup } from '@/components/ui/field'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useTurnstile } from '@/features/auth/hooks/use-turnstile'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { submitRegistrationApplication } from '../api'
import {
  registrationApplicationSchema,
  REGISTRATION_APPLICATION_PURPOSE_LIMIT,
} from '../lib/validation'

type ApplicationFormProps = {
  lookupCode: string
  onSubmitted: (lookupCode: string) => void
}

export function ApplicationForm(props: ApplicationFormProps) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const purposeRemainingId = useId()
  const form = useForm({
    resolver: zodResolver(registrationApplicationSchema(t)),
    defaultValues: { email: '', purpose: '' },
  })
  const [turnstileKey, setTurnstileKey] = useState(0)
  const {
    isTurnstileEnabled,
    turnstileSiteKey,
    turnstileToken,
    setTurnstileToken,
    validateTurnstile,
  } = useTurnstile()
  const clearTurnstile = useCallback(
    () => setTurnstileToken(''),
    [setTurnstileToken]
  )
  const submission = useMutation({
    mutationFn: (values: { email: string; purpose: string }) =>
      submitRegistrationApplication(values, turnstileToken),
    gcTime: 0,
    meta: { errorToast: false },
    onSuccess: (result) => {
      props.onSubmitted(result.lookup_code)
      form.reset()
    },
    onSettled: () => {
      if (isTurnstileEnabled) {
        clearTurnstile()
        setTurnstileKey((key) => key + 1)
      }
    },
  })

  return (
    <>
      <h2 className='registration-application-form-title'>
        {t('Fill in your application')}
      </h2>
      <p className='registration-application-form-description'>
        {t('Enter the email address where you want to receive your code.')}
      </p>
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit((values) => {
            if (validateTurnstile()) submission.mutate(values)
          })}
        >
          <FieldGroup className='gap-4'>
            <FormField
              control={form.control}
              name='email'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('Email address')} <span aria-hidden='true'>*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type='email'
                      autoComplete='email'
                      maxLength={254}
                      placeholder='name@example.com'
                      required
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='purpose'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('Application reason')} <span aria-hidden='true'>*</span>
                  </FormLabel>
                  <FormDescription>
                    {t(
                      'Explain how you plan to use the service in your own words. Applications with vague or AI-generated reasons may be rejected.'
                    )}
                  </FormDescription>
                  <FormControl describedBy={purposeRemainingId}>
                    <Textarea
                      {...field}
                      className='field-sizing-fixed'
                      placeholder={t('How do you plan to use the service?')}
                      rows={5}
                      maxLength={REGISTRATION_APPLICATION_PURPOSE_LIMIT}
                      required
                    />
                  </FormControl>
                  <FieldDescription
                    id={purposeRemainingId}
                    className='text-end text-xs tabular-nums'
                    aria-live='polite'
                  >
                    {t('Remaining characters ({{remaining}})', {
                      remaining: formatNumber(
                        Math.max(
                          0,
                          REGISTRATION_APPLICATION_PURPOSE_LIMIT -
                            field.value.length
                        ),
                        locale
                      ),
                    })}
                  </FieldDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isTurnstileEnabled && (
              <Turnstile
                key={turnstileKey}
                siteKey={turnstileSiteKey}
                onVerify={setTurnstileToken}
                onExpire={clearTurnstile}
              />
            )}
            <Button
              type='submit'
              className='registration-application-submit'
              disabled={
                submission.isPending || (isTurnstileEnabled && !turnstileToken)
              }
            >
              {t('Submit application')}
              {submission.isPending ? (
                <Loader2
                  aria-hidden='true'
                  className='motion-safe:animate-spin'
                />
              ) : (
                <ArrowRight aria-hidden='true' />
              )}
            </Button>
          </FieldGroup>
        </form>
      </Form>
      {submission.isError && (
        <Alert variant='destructive' className='mt-4'>
          <AlertDescription>
            {getServerErrorMessage(
              submission.error,
              t('Failed to submit the application')
            )}
          </AlertDescription>
        </Alert>
      )}
      {props.lookupCode && !submission.isError && (
        <Alert role='status' className='registration-application-receipt'>
          <Check aria-hidden='true' />
          <AlertTitle>
            {t(
              'Your request was received. If approved, a registration code will be sent by email.'
            )}
          </AlertTitle>
          <AlertDescription className='gap-2'>
            <p>
              {t(
                'Save your private lookup code to check the application status.'
              )}
            </p>
            <div className='flex flex-wrap items-center gap-1'>
              <code className='text-xs font-semibold break-all'>
                {props.lookupCode}
              </code>
              <CopyButton
                value={props.lookupCode}
                aria-label={t('Copy lookup code')}
              />
            </div>
          </AlertDescription>
        </Alert>
      )}
    </>
  )
}
