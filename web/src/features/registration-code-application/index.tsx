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
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { Dialog } from '@/components/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useStatus } from '@/hooks/use-status'

import '@/styles/registration-code-application.css'

import { ApplicationForm } from './components/application-form'
import { ApplicationStatusForm } from './components/application-status-form'

export function RegistrationCodeApplicationPage() {
  const { t } = useTranslation()
  const { status, loading } = useStatus()
  const [lookupCode, setLookupCode] = useState('')
  const [receiptOpen, setReceiptOpen] = useState(false)
  const applicationsOpen = Boolean(
    status?.registration_code_enabled ?? status?.data?.registration_code_enabled
  )
  const title = t('Registration code application')
  let applicationPanel: ReactNode = (
    <Alert>
      <AlertDescription>
        {t('Registration code applications are closed')}
      </AlertDescription>
    </Alert>
  )
  if (applicationsOpen) {
    applicationPanel = (
      <ApplicationForm
        onSubmitted={(code) => {
          setLookupCode(code)
          setReceiptOpen(true)
        }}
      />
    )
  }
  if (loading && !status) {
    applicationPanel = <Skeleton className='h-60 w-full' />
  }

  return (
    <div className='registration-application'>
      <main className='registration-application-layout'>
        <section className='registration-application-intro'>
          <div className='registration-application-eyebrow'>{title}</div>
          <h1>
            {t('Apply to join')}
            <br />
            <span>{t('Start exploring AI')}</span>
          </h1>
          <p>
            {t(
              'Submit your email address and reason for applying. If approved, your registration code will be sent by email. Check your inbox or spam folder.'
            )}
          </p>
        </section>
        <Card className='registration-application-card'>
          <CardContent className='p-0'>
            <Tabs defaultValue='apply'>
              <TabsList
                aria-label={title}
                className='registration-application-tabs'
              >
                <TabsTrigger value='apply'>{t('Application form')}</TabsTrigger>
                <TabsTrigger value='lookup'>
                  {t('Application lookup')}
                </TabsTrigger>
              </TabsList>
              <TabsContent value='apply'>{applicationPanel}</TabsContent>
              <TabsContent value='lookup'>
                <ApplicationStatusForm initialLookupCode={lookupCode} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>
      {lookupCode && (
        <Dialog
          open={receiptOpen}
          onOpenChange={setReceiptOpen}
          title={t(
            'Your request was received. If approved, a registration code will be sent by email.'
          )}
          description={t(
            'Save your private lookup code to check the application status.'
          )}
          contentClassName='sm:max-w-md'
          headerClassName='pe-8'
        >
          <div className='bg-muted flex items-center justify-between gap-2 rounded-md px-3 py-2'>
            <code className='min-w-0 text-sm font-semibold break-all'>
              {lookupCode}
            </code>
            <CopyButton value={lookupCode} aria-label={t('Copy lookup code')} />
          </div>
          <p className='text-muted-foreground mt-3 text-xs leading-relaxed'>
            {t(
              'Emails from our domain may be treated as low priority and end up in your spam folder. Please check it. Registration codes are generally valid for 2 days.'
            )}
          </p>
        </Dialog>
      )}
    </div>
  )
}
