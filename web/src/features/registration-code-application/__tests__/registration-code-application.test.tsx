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
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AxiosAdapter } from 'axios'
import { describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'
import { STATUS_QUERY_KEY } from '@/lib/status-query'

import { RegistrationCodeApplicationPage } from '..'
import { getRegistrationApplications } from '../api'
import { ApplicationReviewTable } from '../components/application-review-table'
import { PendingApplicationBadge } from '../components/pending-application-badge'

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

function renderApplicationReviewTable() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <ApplicationReviewTable />
    </QueryClientProvider>
  )
}

function renderPendingApplicationBadge() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <PendingApplicationBadge />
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

  it('opens the receipt dialog on submission and uses the private code for lookup', async () => {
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
    const receipt = await screen.findByRole('dialog', {
      name: 'Your request was received. If approved, a registration code will be sent by email.',
    })
    expect(receipt).toHaveAccessibleDescription(
      'Save your private lookup code to check the application status.'
    )
    expect(within(receipt).getByText(lookupCode)).toBeVisible()
    expect(
      within(receipt).getByRole('button', { name: 'Copy lookup code' })
    ).toBeEnabled()
    expect(post).toHaveBeenNthCalledWith(
      1,
      '/api/registration-code/application',
      {
        email: 'user@example.com',
        purpose: 'Comparing model outputs',
      },
      expect.objectContaining({ skipAuthRefresh: true })
    )

    await user.keyboard('{Escape}')
    await waitFor(() => expect(receipt).not.toBeInTheDocument())
    expect(screen.queryByText(lookupCode)).not.toBeInTheDocument()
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

  it('sends a new review list request when a previous request was canceled', async () => {
    const originalAdapter = api.defaults.adapter
    const page = { items: [], total: 0 }
    const adapter = vi.fn<AxiosAdapter>(async (config) => ({
      config,
      data: { success: true, data: page },
      headers: {},
      status: 200,
      statusText: 'OK',
    }))
    api.defaults.adapter = adapter

    try {
      const params = { p: 1, page_size: 10 }
      const previous = new AbortController()
      const canceled = getRegistrationApplications(params, previous.signal)
      previous.abort()
      const reloaded = getRegistrationApplications(
        params,
        new AbortController().signal
      )

      const [abortedResult, reloadedResult] = await Promise.allSettled([
        canceled,
        reloaded,
      ])
      expect(abortedResult).toMatchObject({
        status: 'rejected',
        reason: { code: 'ERR_CANCELED' },
      })
      expect(reloadedResult).toEqual({ status: 'fulfilled', value: page })
      expect(adapter).toHaveBeenCalledOnce()
    } finally {
      api.defaults.adapter = originalAdapter
    }
  })

  it('refreshes the current application list', async () => {
    const user = userEvent.setup()
    const page = { items: [], total: 0 }
    const get = vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: true, data: page },
    })
    renderApplicationReviewTable()

    const refresh = await screen.findByRole('button', { name: 'Refresh' })
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1))
    await user.click(refresh)

    await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
    expect(get).toHaveBeenLastCalledWith(
      '/api/registration-code/applications',
      expect.objectContaining({
        params: expect.objectContaining({
          p: 1,
          page_size: 10,
        }),
      })
    )
  })

  it('shows the number of applications pending review', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: true, data: { items: [], total: 4 } },
    })
    renderPendingApplicationBadge()

    expect(
      await screen.findByLabelText('Applications pending review: 4')
    ).toHaveTextContent('4')
    expect(get).toHaveBeenCalledWith(
      '/api/registration-code/applications',
      expect.objectContaining({
        params: expect.objectContaining({
          p: 1,
          page_size: 1,
          status: 'pending',
        }),
      })
    )
  })

  it('hides the pending badge when no applications are waiting', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: true, data: { items: [], total: 0 } },
    })
    renderPendingApplicationBadge()

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        '/api/registration-code/applications',
        expect.objectContaining({
          params: expect.objectContaining({ status: 'pending' }),
        })
      )
    )
    expect(
      screen.queryByLabelText('Applications pending review: 0')
    ).not.toBeInTheDocument()
  })

  it('filters applications by the entered email keyword', async () => {
    const user = userEvent.setup()
    const page = { items: [], total: 0 }
    const get = vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: true, data: page },
    })
    renderApplicationReviewTable()

    const search = await screen.findByPlaceholderText('Filter by email...')
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1))
    await user.type(search, 'rst@ex')

    await waitFor(
      () =>
        expect(get).toHaveBeenLastCalledWith(
          '/api/registration-code/applications',
          expect.objectContaining({
            params: expect.objectContaining({ keyword: 'rst@ex' }),
          })
        ),
      { timeout: 2000 }
    )
  })

  it('deletes a single application after confirmation and refreshes the list', async () => {
    const user = userEvent.setup()
    const application = {
      id: 'receipt-digest',
      email: 'delete@example.com',
      purpose: 'Cleanup',
      status: 'rejected',
      submitted_at: 1800000000,
      reviewed_at: 1800000000,
      reviewed_by: 2,
      sent_at: 0,
    }
    const get = vi.spyOn(api, 'get').mockResolvedValue({
      data: { success: true, data: { items: [application], total: 1 } },
    })
    const remove = vi.spyOn(api, 'delete').mockResolvedValue({
      data: { success: true, data: {} },
    })
    renderApplicationReviewTable()

    const [deleteButton] = await screen.findAllByRole('button', {
      name: 'Delete',
    })
    await user.click(deleteButton)
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Delete application',
    })
    expect(dialog).toHaveTextContent(
      'This permanently deletes the application from delete@example.com. Issued registration codes are not affected.'
    )
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() =>
      expect(remove).toHaveBeenCalledWith(
        '/api/registration-code/applications/receipt-digest'
      )
    )
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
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
    renderApplicationReviewTable()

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
