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
      <ApplicationForm lookupCode={lookupCode} onSubmitted={setLookupCode} />
    )
  }
  if (loading && !status)
    applicationPanel = <Skeleton className='h-60 w-full' />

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
    </div>
  )
}
