import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { api } from '@/lib/api'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { Channels } from '../..'
import { channelSchema, type ChannelTestResponse } from '../../types'

const originalAuth = useAuthStore.getState().auth
const channelID = 9
const channelName = 'Model diagnostics channel'
const requestedModel =
  'requested-provider/requested-model-with-an-identifier-that-exceeds-the-column-width'
const returnedModel =
  'different-provider/returned-model-with-an-identifier-that-exceeds-the-column-width'

let queryClient: QueryClient

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  useAuthStore.setState({
    auth: {
      ...originalAuth,
      user: { id: 1, username: 'root', role: ROLE.SUPER_ADMIN },
    },
  })
  localStorage.clear()
  localStorage.setItem('channels:view-mode', 'table')
})

afterEach(() => {
  cleanup()
  queryClient.clear()
  useAuthStore.setState({ auth: originalAuth })
  localStorage.clear()
})

async function openChannelModelTests(
  models: string[],
  testModel: (
    name: string
  ) => ChannelTestResponse | Promise<ChannelTestResponse>
) {
  const channel = channelSchema.parse({
    id: channelID,
    name: channelName,
    type: 1,
    key: '',
    status: 1,
    created_time: 1,
    test_time: 0,
    response_time: 0,
    balance_updated_time: 0,
    models: models.join(','),
    test_model: models[0],
  })
  vi.spyOn(api, 'get').mockImplementation(async (url, config) => {
    switch (url) {
      case '/api/channel':
        return {
          data: {
            success: true,
            data: { items: [channel], total: 1, type_counts: { '1': 1 } },
          },
        }
      case `/api/channel/test/${channelID}`: {
        const params = config?.params
        if (
          !params ||
          typeof params !== 'object' ||
          !('model' in params) ||
          typeof params.model !== 'string'
        ) {
          throw new Error('Expected a requested model for the channel test')
        }
        return { data: await testModel(params.model) }
      }
      case '/api/channel/ops':
        return { data: { success: true, data: {} } }
      default:
        return { data: { success: true, data: [] } }
    }
  })

  const root = createRootRoute()
  const auth = createRoute({ getParentRoute: () => root, id: '_authenticated' })
  const channelsRoute = createRoute({
    getParentRoute: () => auth,
    path: 'channels/',
    component: Channels,
  })
  const router = createRouter({
    routeTree: root.addChildren([auth.addChildren([channelsRoute])]),
    history: createMemoryHistory({ initialEntries: ['/channels/'] }),
  })
  await router.load()
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )

  const user = userEvent.setup()
  const channelRow = await screen.findByRole('row', {
    name: new RegExp(channelName),
  })
  await user.click(
    within(channelRow).getByRole('button', { name: 'Open menu' })
  )
  await user.click(
    await screen.findByRole('menuitem', { name: 'Test Connection' })
  )
  const dialog = within(
    await screen.findByRole('dialog', { name: /Test Channel Connection/ })
  )
  const table = within(dialog.getByRole('table'))
  return { user, table, dialog }
}

test('the model table keeps actions on the left and has no selection column', async () => {
  const { table } = await openChannelModelTests([requestedModel], () => ({
    success: true,
  }))

  const headers = table.getAllByRole('columnheader')
  expect(headers.map((header) => header.textContent)).toEqual([
    'Actions',
    'Request Model',
    'Status',
    'Response Model',
    'Result',
  ])
  expect(headers[0]).toHaveClass('sticky', 'left-0')
  const row = within(
    table.getByRole('row', { name: new RegExp(requestedModel) })
  )
  expect(row.getAllByRole('cell')[0]).toHaveClass('sticky', 'left-0')
  expect(row.getByRole('button', { name: 'Test Connection' })).toBeEnabled()
  expect(table.queryByRole('checkbox')).not.toBeInTheDocument()
})

test('testing a long model exposes both complete names on hover and flags a mismatch', async () => {
  const { user, table } = await openChannelModelTests([requestedModel], () => ({
    success: true,
    time: 0.2,
    response_model: { returned_model: returnedModel, mismatch: true },
  }))
  const row = within(
    table.getByRole('row', { name: new RegExp(requestedModel) })
  )

  const requested = row.getByText(requestedModel)
  expect(requested).toHaveClass('truncate')
  await user.hover(requested)
  expect(
    await screen.findByText(requestedModel, {
      selector: '[data-slot="tooltip-content"]',
    })
  ).toBeVisible()
  await user.unhover(requested)

  await user.click(row.getByRole('button', { name: 'Test Connection' }))

  const returned = await row.findByText(returnedModel)
  expect(returned).toHaveClass('truncate')
  expect(row.getByText('Success')).toBeVisible()
  await user.hover(returned)
  expect(
    await screen.findByText(`Response model mismatch: ${returnedModel}`, {
      selector: '[data-slot="tooltip-content"]',
    })
  ).toBeVisible()
})

test('a batch shows reported matching models and leaves unreported models blank', async () => {
  const matchingModel = 'matching-model'
  const noModel = 'no-model-declared'
  const { user, table, dialog } = await openChannelModelTests(
    [matchingModel, noModel],
    (model) => ({
      success: true,
      time: 0.2,
      response_model:
        model === matchingModel
          ? { returned_model: matchingModel, mismatch: false }
          : undefined,
    })
  )

  await user.click(dialog.getByRole('button', { name: 'Test all 2 models' }))

  const matching = within(table.getByRole('row', { name: /matching-model/ }))
  const unreported = within(
    table.getByRole('row', { name: /no-model-declared/ })
  )
  await matching.findByText('Success')
  await unreported.findByText('Success')
  expect(matching.getAllByRole('cell')[3]).toHaveTextContent(matchingModel)
  expect(
    matching.queryByText('Response model mismatch')
  ).not.toBeInTheDocument()
  expect(unreported.getAllByRole('cell')[3]).toHaveTextContent('—')
})

test('a failed retest clears the previous response model', async () => {
  const testModel = vi
    .fn<() => ChannelTestResponse>()
    .mockReturnValueOnce({
      success: true,
      response_model: { returned_model: returnedModel, mismatch: true },
    })
    .mockReturnValueOnce({ success: false, message: 'Upstream unavailable' })
  const { user, table } = await openChannelModelTests(
    [requestedModel],
    testModel
  )
  const row = within(
    table.getByRole('row', { name: new RegExp(requestedModel) })
  )
  await user.click(row.getByRole('button', { name: 'Test Connection' }))
  await row.findByText(returnedModel)
  await user.click(row.getByRole('button', { name: 'Test Connection' }))

  expect(await row.findByText('Failed')).toBeVisible()
  expect(row.getAllByRole('cell')[3]).toHaveTextContent('—')
  expect(row.queryByText(returnedModel)).not.toBeInTheDocument()
})

test('successful models can be copied without selecting rows', async () => {
  const { user, table, dialog } = await openChannelModelTests(
    ['working-model', 'failing-model'],
    (model) =>
      model === 'working-model'
        ? { success: true }
        : { success: false, message: 'Upstream unavailable' }
  )

  await user.click(dialog.getByRole('button', { name: 'Test all 2 models' }))
  await table.findByText('Failed')
  await user.click(
    await dialog.findByRole('button', { name: 'Copy successful models (1)' })
  )

  expect(await navigator.clipboard.readText()).toBe('working-model')
})
