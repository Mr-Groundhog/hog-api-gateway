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
import { api } from '@/lib/api'
import {
  createServerError,
  requireServerSuccess,
} from '@/lib/server-error-message'

export type RegistrationApplicationStatus =
  | 'pending'
  | 'rejected'
  | 'sending'
  | 'send_failed'
  | 'sent'

export type PublicApplicationStatus = 'pending' | 'approved' | 'rejected'

export type RegistrationApplication = {
  id: string
  email: string
  purpose: string
  status: RegistrationApplicationStatus
  submitted_at: number
  reviewed_at: number
  reviewed_by: number
  sent_at: number
}

export type RegistrationApplicationAction = 'approve' | 'reject' | 'resend'

type Response<T> = { success: boolean; data?: T; message?: string }

export const registrationApplicationQueryKey = [
  'registration-code-applications',
]

const applicationPath = '/api/registration-code/application'
const reviewPath = '/api/registration-code/applications'

function getData<T>(response: Response<T>): T {
  requireServerSuccess(response)
  if (response.data === undefined) throw createServerError(response)
  return response.data
}

export async function submitRegistrationApplication(
  payload: { email: string; purpose: string },
  turnstile: string
) {
  const { data } = await api.post<Response<{ lookup_code: string }>>(
    applicationPath,
    payload,
    {
      params: turnstile ? { turnstile } : undefined,
      skipAuthRefresh: true,
      headers: { 'Cache-Control': null },
    }
  )
  return getData(data)
}

export async function lookupRegistrationApplication(lookupCode: string) {
  const { data } = await api.post<
    Response<{ status: PublicApplicationStatus }>
  >(
    `${applicationPath}/status`,
    { lookup_code: lookupCode },
    { skipAuthRefresh: true, headers: { 'Cache-Control': null } }
  )
  return getData(data)
}

export async function getRegistrationApplications(
  params: { p: number; page_size: number; keyword?: string; status?: string },
  signal: AbortSignal
) {
  const { data } = await api.get<
    Response<{ items: RegistrationApplication[]; total: number }>
  >(reviewPath, {
    params,
    signal,
    // React Query deduplicates the list without sharing aborted requests.
    disableDuplicate: true,
    skipErrorHandler: true,
  })
  return getData(data)
}

export async function reviewRegistrationApplication(
  id: string,
  action: RegistrationApplicationAction
) {
  const { data } = await api.post<
    Response<{ status: RegistrationApplicationStatus }>
  >(`${reviewPath}/${encodeURIComponent(id)}/${action}`)
  return getData(data)
}

export async function deleteRegistrationApplication(id: string) {
  const { data } = await api.delete<Response<Record<string, never>>>(
    `${reviewPath}/${encodeURIComponent(id)}`
  )
  requireServerSuccess(data)
}
