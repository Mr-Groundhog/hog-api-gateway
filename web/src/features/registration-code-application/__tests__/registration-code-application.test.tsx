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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'
import { STATUS_QUERY_KEY } from '@/lib/status-query'

import { RegistrationCodeApplicationPage } from '..'
import { ApplicationReviewTable } from '../components/application-review-table'

async function renderApplicationPage(registrationCodeEnabled: boolean) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const status = { registration_code_enabled: registrationCodeEnabled }
  client.setQueryData(STATUS_QUERY_KEY, status)
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { success: true, data: status },
  })
  const rootRoute = createRootRoute({
    component: RegistrationCodeApplicationPage,
  })
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory(),
  })
  await router.load()
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}

describe('Registration code application', () => {
  it('keeps application lookup available when submissions are closed', async () => {
    const user = userEvent.setup()
    await renderApplicationPage(false)
    expect(
      await screen.findByText('Registration code applications are closed')
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Submit application' })
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Application lookup' }))
    expect(
      screen.getByRole('tab', { name: 'Application lookup' })
    ).toHaveAttribute('aria-selected', 'true')
    expect(
      screen.getByRole('textbox', { name: 'Lookup code' })
    ).toBeInTheDocument()
  })

  it('submits the form and looks up the real status using the private receipt', async () => {
    const user = userEvent.setup()
    const lookupCode = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    const post = vi
      .spyOn(api, 'post')
      .mockResolvedValueOnce({
        data: { success: true, data: { lookup_code: lookupCode } },
      })
      .mockResolvedValueOnce({
        data: { success: true, data: { status: 'approved' } },
      })
    await renderApplicationPage(true)

    const email = await screen.findByRole('textbox', { name: 'Email address' })
    const submit = screen.getByRole('button', { name: 'Submit application' })
    await user.click(submit)
    expect(await screen.findByText('Enter a valid email address')).toBeVisible()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(post).not.toHaveBeenCalled()

    await user.type(email, 'user@example.com')
    await user.type(
      screen.getByRole('textbox', { name: 'Application reason' }),
      '  Comparing model outputs  '
    )
    await user.click(submit)
    expect(await screen.findByText(lookupCode)).toBeVisible()
    expect(post).toHaveBeenNthCalledWith(
      1,
      '/api/registration-code/application',
      {
        email: 'user@example.com',
        purpose: 'Comparing model outputs',
      },
      expect.objectContaining({ skipAuthRefresh: true })
    )

    await user.click(screen.getByRole('tab', { name: 'Application lookup' }))
    expect(screen.getByRole('textbox', { name: 'Lookup code' })).toHaveValue(
      lookupCode
    )
    await user.click(screen.getByRole('button', { name: 'Check status' }))
    expect(await screen.findByText('Approved')).toBeVisible()
    expect(post).toHaveBeenNthCalledWith(
      2,
      '/api/registration-code/application/status',
      {
        lookup_code: lookupCode,
      },
      expect.objectContaining({ skipAuthRefresh: true })
    )
  })

  it('shows a five-row textarea with guidance for the application reason', async () => {
    await renderApplicationPage(true)
    const reason = await screen.findByRole('textbox', {
      name: 'Application reason',
    })

    expect(reason).toHaveAttribute('rows', '5')
    expect(reason).toHaveAccessibleDescription(
      'Explain how you plan to use the service in your own words. Applications with vague or AI-generated reasons may be rejected. Remaining characters (500)'
    )
  })

  it('updates the remaining character count after pasting and deleting', async () => {
    const user = userEvent.setup()
    await renderApplicationPage(true)
    const reason = await screen.findByRole('textbox', {
      name: 'Application reason',
    })
    const allowed = '申'.repeat(500)

    expect(screen.getByText('Remaining characters (500)')).toBeVisible()
    await user.click(reason)
    await user.paste(`${allowed}超出`)

    expect(reason).toHaveValue(allowed)
    expect(screen.getByText('Remaining characters (0)')).toBeVisible()
    await user.keyboard('{Backspace}')
    expect(screen.getByText('Remaining characters (1)')).toBeVisible()
  })

  it('renders reasons as text in the review dialog and allows resending after a mail failure', async () => {
    const user = userEvent.setup()
    const purpose = '<strong>Evaluate the API for a course</strong>'
    const application = {
      id: 'receipt-digest',
      email: 'user@example.com',
      purpose,
      status: 'send_failed',
      submitted_at: 1800000000,
      reviewed_at: 1800000000,
      reviewed_by: 2,
      sent_at: 0,
    }
    vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: true, data: { items: [application], total: 1 } },
    })
    const post = vi
      .spyOn(api, 'post')
      .mockResolvedValue({ data: { success: true, data: { status: 'sent' } } })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <ApplicationReviewTable />
      </QueryClientProvider>
    )

    const [details] = await screen.findAllByRole('button', {
      name: 'View details',
    })
    await user.click(details)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(purpose)).toBeInTheDocument()
    expect(dialog.querySelector('strong')).toBeNull()
    await user.click(
      within(dialog).getByRole('button', { name: 'Resend email' })
    )
    expect(post).toHaveBeenCalledWith(
      '/api/registration-code/applications/receipt-digest/resend'
    )
  })
})
