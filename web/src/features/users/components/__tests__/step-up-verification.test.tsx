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
import type { Row } from '@tanstack/react-table'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import type { User } from '../../types'
import { BanByConditionDialog } from '../ban-by-condition-dialog'
import { DataTableRowActions } from '../data-table-row-actions'
import { UsersDeleteDialog } from '../users-delete-dialog'
import { UsersProvider, useUsers } from '../users-provider'

const ROOT_OPERATOR = { id: 1, username: 'root-operator', role: ROLE.SUPER_ADMIN }
const ADMIN_OPERATOR = { id: 9, username: 'admin-operator', role: ROLE.ADMIN }

const target: User = {
  id: 2,
  username: 'managed-user',
  display_name: 'Managed user',
  role: 1,
  status: 1,
  quota: 0,
  used_quota: 0,
  request_count: 0,
  group: 'default',
}

function mockVerification(scope: string, proofToken: string) {
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url === '/api/verify/methods') {
      return {
        data: {
          success: true,
          data: {
            scope,
            methods: [{ method: '2fa', available: true }],
            oauth_providers: [],
            password_encryption_enabled: false,
          },
        },
      }
    }
    return { data: { success: true, data: [] } }
  })
  return {
    data: {
      success: true,
      data: {
        proof_token: proofToken,
        method: '2fa',
        scope,
        expires_at: Math.floor(Date.now() / 1000) + 60,
      },
    },
  }
}

function OpenDeleteDialog() {
  const users = useUsers()
  useEffect(() => {
    users.setCurrentRow(target)
    users.setOpen('delete')
    // The harness only seeds provider state once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}

function OpenBanByConditionDialog() {
  const users = useUsers()
  useEffect(() => {
    users.setOpen('ban_by_condition')
    // The harness only seeds provider state once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}

function renderInProvider(children: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <UsersProvider>{children}</UsersProvider>
    </QueryClientProvider>
  )
}

async function completeTwoFactorVerification() {
  await userEvent.type(
    await screen.findByLabelText('Authenticator code or backup code'),
    '123456'
  )
  await userEvent.click(screen.getByRole('button', { name: 'Verify' }))
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  useAuthStore.getState().auth.reset()
})

it('deleting a user sends the request only with a single-use proof for that user', async () => {
  useAuthStore.getState().auth.setUser(ADMIN_OPERATOR)
  const proof = mockVerification('admin.user.delete', 'delete-proof')
  const post = vi.spyOn(api, 'post').mockImplementation(async (url) => {
    if (url === '/api/verify') return proof
    if (url === '/api/user/2/delete') return { data: { success: true } }
    throw new Error(`Unexpected POST ${url}`)
  })
  renderInProvider(
    <>
      <OpenDeleteDialog />
      <UsersDeleteDialog />
    </>
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await screen.findByLabelText('Authenticator code or backup code')
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(post).not.toHaveBeenCalled()
  await completeTwoFactorVerification()
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/user/2/delete',
      undefined,
      expect.objectContaining({
        headers: { 'X-Security-Proof': 'delete-proof' },
        singleUseAuthorization: true,
      })
    )
  )
  expect(post).toHaveBeenCalledWith(
    '/api/verify',
    expect.objectContaining({
      scope: 'admin.user.delete',
      context: { user_id: 2 },
    }),
    expect.anything()
  )
})

it('cancelling verification leaves the user untouched and returns to the confirmation', async () => {
  useAuthStore.getState().auth.setUser(ADMIN_OPERATOR)
  mockVerification('admin.user.delete', 'delete-proof')
  const post = vi.spyOn(api, 'post')
  renderInProvider(
    <>
      <OpenDeleteDialog />
      <UsersDeleteDialog />
    </>
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await screen.findByLabelText('Authenticator code or backup code')
  await userEvent.keyboard('{Escape}')
  await screen.findByRole('alertdialog')
  expect(post).not.toHaveBeenCalled()
})

it('disabling a user from the row menu binds the proof to the user and action', async () => {
  useAuthStore.getState().auth.setUser(ADMIN_OPERATOR)
  const proof = mockVerification('admin.user.manage', 'manage-proof')
  const post = vi.spyOn(api, 'post').mockImplementation(async (url) => {
    if (url === '/api/verify') return proof
    if (url === '/api/user/manage') return { data: { success: true } }
    throw new Error(`Unexpected POST ${url}`)
  })
  renderInProvider(
    <DataTableRowActions row={{ original: target } as Row<User>} />
  )
  await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
  await userEvent.click(
    await screen.findByRole('menuitem', { name: 'Disable' })
  )
  // The ban reason is collected first; the step-up proof is requested only
  // after the reason is confirmed.
  await userEvent.click(await screen.findByRole('button', { name: 'Disable' }))
  expect(post).not.toHaveBeenCalledWith(
    '/api/user/manage',
    expect.anything(),
    expect.anything()
  )
  await completeTwoFactorVerification()
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/user/manage',
      { id: 2, action: 'disable', ban_reason: 'batch_activity_check' },
      expect.objectContaining({
        headers: { 'X-Security-Proof': 'manage-proof' },
        singleUseAuthorization: true,
      })
    )
  )
  expect(post).toHaveBeenCalledWith(
    '/api/verify',
    expect.objectContaining({
      scope: 'admin.user.manage',
      context: { user_id: 2, action: 'disable' },
    }),
    expect.anything()
  )
})

it('banning users by condition binds the proof to the condition it authorizes', async () => {
  useAuthStore.getState().auth.setUser(ADMIN_OPERATOR)
  const proof = mockVerification('admin.user.manage_batch', 'batch-proof')
  const post = vi.spyOn(api, 'post').mockImplementation(async (url) => {
    if (url === '/api/verify') return proof
    if (url === '/api/user/ban_by_condition') {
      return { data: { success: true, data: { banned: 2 } } }
    }
    throw new Error(`Unexpected POST ${url}`)
  })
  renderInProvider(
    <>
      <OpenBanByConditionDialog />
      <BanByConditionDialog />
    </>
  )
  await userEvent.click(
    await screen.findByRole('button', { name: 'Confirm ban' })
  )
  expect(post).not.toHaveBeenCalledWith(
    '/api/user/ban_by_condition',
    expect.anything(),
    expect.anything()
  )
  await completeTwoFactorVerification()
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/user/ban_by_condition',
      { mode: 'last_login', before: expect.any(Number) },
      expect.objectContaining({
        headers: { 'X-Security-Proof': 'batch-proof' },
        singleUseAuthorization: true,
      })
    )
  )
  expect(post).toHaveBeenCalledWith(
    '/api/verify',
    expect.objectContaining({
      scope: 'admin.user.manage_batch',
      context: { mode: 'last_login', before: expect.any(Number) },
    }),
    expect.anything()
  )
  // The proof must authorize the exact cut-off that is sent, so both values
  // come from a single resolution of the condition.
  const proofContext = post.mock.calls.find(
    ([url]) => url === '/api/verify'
  )?.[1] as { context: { before: number } }
  const bannedBefore = post.mock.calls.find(
    ([url]) => url === '/api/user/ban_by_condition'
  )?.[1] as { before: number }
  expect(proofContext.context.before).toBe(bannedBefore.before)
})

// The super administrator is exempt from step-up verification for ban,
// enable and delete: the service enforces the same exemption, so the requests
// carry no X-Security-Proof at all.
it('root deletes a user without the step-up dialog', async () => {
  useAuthStore.getState().auth.setUser(ROOT_OPERATOR)
  const post = vi.spyOn(api, 'post')
  const del = vi
    .spyOn(api, 'delete')
    .mockResolvedValue({ data: { success: true } })
  renderInProvider(
    <>
      <OpenDeleteDialog />
      <UsersDeleteDialog />
    </>
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(del).toHaveBeenCalledWith('/api/user/2/', {}))
  expect(post).not.toHaveBeenCalled()
  expect(
    screen.queryByLabelText('Authenticator code or backup code')
  ).not.toBeInTheDocument()
})

it('root disables a user without the step-up dialog', async () => {
  useAuthStore.getState().auth.setUser(ROOT_OPERATOR)
  const post = vi.spyOn(api, 'post').mockImplementation(async (url) => {
    if (url === '/api/user/manage') return { data: { success: true } }
    throw new Error(`Unexpected POST ${url}`)
  })
  renderInProvider(
    <DataTableRowActions row={{ original: target } as Row<User>} />
  )
  await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
  await userEvent.click(
    await screen.findByRole('menuitem', { name: 'Disable' })
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Disable' }))
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/user/manage',
      { id: 2, action: 'disable', ban_reason: 'batch_activity_check' },
      {}
    )
  )
})

it('root bans users by condition without the step-up dialog', async () => {
  useAuthStore.getState().auth.setUser(ROOT_OPERATOR)
  const post = vi.spyOn(api, 'post').mockImplementation(async (url) => {
    if (url === '/api/user/ban_by_condition') {
      return { data: { success: true, data: { banned: 2 } } }
    }
    throw new Error(`Unexpected POST ${url}`)
  })
  renderInProvider(
    <>
      <OpenBanByConditionDialog />
      <BanByConditionDialog />
    </>
  )
  await userEvent.click(
    await screen.findByRole('button', { name: 'Confirm ban' })
  )
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/user/ban_by_condition',
      { mode: 'last_login', before: expect.any(Number) },
      {}
    )
  )
})

it('root enables a user without the step-up dialog', async () => {
  useAuthStore.getState().auth.setUser(ROOT_OPERATOR)
  const post = vi.spyOn(api, 'post').mockImplementation(async (url) => {
    if (url === '/api/user/manage') return { data: { success: true } }
    throw new Error(`Unexpected POST ${url}`)
  })
  renderInProvider(
    <DataTableRowActions
      row={{ original: { ...target, status: 2 } } as Row<User>}
    />
  )
  await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Enable' }))
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/user/manage',
      { id: 2, action: 'enable' },
      {}
    )
  )
  expect(
    screen.queryByLabelText('Authenticator code or backup code')
  ).not.toBeInTheDocument()
})

it('an ordinary admin still verifies before enabling a user', async () => {
  useAuthStore.getState().auth.setUser(ADMIN_OPERATOR)
  const proof = mockVerification('admin.user.manage', 'enable-proof')
  const post = vi.spyOn(api, 'post').mockImplementation(async (url) => {
    if (url === '/api/verify') return proof
    if (url === '/api/user/manage') return { data: { success: true } }
    throw new Error(`Unexpected POST ${url}`)
  })
  renderInProvider(
    <DataTableRowActions
      row={{ original: { ...target, status: 2 } } as Row<User>}
    />
  )
  await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Enable' }))
  await completeTwoFactorVerification()
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/user/manage',
      { id: 2, action: 'enable' },
      expect.objectContaining({
        headers: { 'X-Security-Proof': 'enable-proof' },
        singleUseAuthorization: true,
      })
    )
  )
  expect(post).toHaveBeenCalledWith(
    '/api/verify',
    expect.objectContaining({
      scope: 'admin.user.manage',
      context: { user_id: 2, action: 'enable' },
    }),
    expect.anything()
  )
})
