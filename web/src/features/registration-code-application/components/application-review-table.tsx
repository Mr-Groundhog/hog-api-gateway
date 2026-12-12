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
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type {
  ColumnDef,
  ColumnFiltersState,
  PaginationState,
} from '@tanstack/react-table'
import { RefreshCw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTablePage, useDataTable } from '@/components/data-table'
import { Dialog } from '@/components/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatNumber, formatTimestamp } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

import {
  deleteRegistrationApplication,
  getRegistrationApplications,
  registrationApplicationQueryKey,
  reviewRegistrationApplication,
  type RegistrationApplication,
  type RegistrationApplicationAction,
  type RegistrationApplicationStatus,
} from '../api'

export function ApplicationReviewTable() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [globalFilter, setGlobalFilter] = useState('')
  const [selected, setSelected] = useState<RegistrationApplication | null>(null)
  const [deleteTarget, setDeleteTarget] =
    useState<RegistrationApplication | null>(null)
  const filter = columnFilters.find((item) => item.id === 'status')?.value
  const status =
    Array.isArray(filter) && typeof filter[0] === 'string'
      ? filter[0]
      : undefined
  const keyword = globalFilter.trim()

  const applications = useQuery({
    queryKey: [
      ...registrationApplicationQueryKey,
      pagination,
      keyword,
      status,
    ],
    queryFn: ({ signal }) =>
      getRegistrationApplications(
        {
          p: pagination.pageIndex + 1,
          page_size: pagination.pageSize,
          keyword: keyword || undefined,
          status,
        },
        signal
      ),
    placeholderData: keepPreviousData,
    meta: { errorToast: false },
  })
  const review = useMutation({
    mutationFn: (request: {
      id: string
      action: RegistrationApplicationAction
    }) => reviewRegistrationApplication(request.id, request.action),
    meta: { errorToast: false },
    onSuccess: (result) => {
      setSelected(null)
      if (result.status === 'send_failed') {
        toast.error(
          t(
            'Approved, but the email could not be sent. You can retry from the review list.'
          )
        )
      } else if (result.status === 'sent') {
        toast.success(t('Registration code email sent'))
      } else {
        toast.success(t('Application rejected'))
      }
    },
    onError: (error) =>
      handleServerError(error, t('Failed to update the application')),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: registrationApplicationQueryKey,
      }),
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteRegistrationApplication(id),
    meta: { errorToast: false },
    onSuccess: () => {
      setDeleteTarget(null)
      toast.success(t('Application deleted'))
    },
    onError: (error) =>
      handleServerError(error, t('Failed to delete the application')),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: registrationApplicationQueryKey,
      }),
  })

  const statusLabels: Record<RegistrationApplicationStatus, string> = {
    pending: t('Under review'),
    rejected: t('Rejected'),
    sending: t('Sending email'),
    send_failed: t('Email delivery failed'),
    sent: t('Email sent'),
  }
  const columns: ColumnDef<RegistrationApplication, unknown>[] = [
    {
      accessorKey: 'email',
      header: t('Email address'),
      cell: ({ row }) => (
        <span className='break-all'>{row.original.email}</span>
      ),
    },
    {
      accessorKey: 'purpose',
      header: t('Application reason'),
      cell: ({ row }) => (
        <p className='line-clamp-2 max-w-72 wrap-anywhere'>
          {row.original.purpose}
        </p>
      ),
    },
    {
      accessorKey: 'status',
      header: t('Status'),
      cell: ({ row }) => (
        <Badge
          variant={
            row.original.status === 'send_failed' ? 'destructive' : 'outline'
          }
        >
          {statusLabels[row.original.status]}
        </Badge>
      ),
    },
    {
      accessorKey: 'submitted_at',
      header: t('Submitted at'),
      cell: ({ row }) => formatTimestamp(row.original.submitted_at),
    },
    {
      id: 'actions',
      header: t('Actions'),
      cell: ({ row }) => (
        <div className='flex items-center gap-2'>
          <Button
            variant='outline'
            size='sm'
            onClick={() => setSelected(row.original)}
          >
            {t('View details')}
          </Button>
          <Button
            variant='outline'
            size='sm'
            className='text-destructive hover:text-destructive'
            onClick={() => setDeleteTarget(row.original)}
          >
            <Trash2 aria-hidden='true' />
            {t('Delete')}
          </Button>
        </div>
      ),
    },
  ]
  const { table } = useDataTable({
    data: applications.data?.items ?? [],
    columns,
    columnFilters,
    onColumnFiltersChange: (updater) => {
      setColumnFilters(updater)
      setPagination((current) => ({ ...current, pageIndex: 0 }))
    },
    globalFilter,
    onGlobalFilterChange: (updater) => {
      setGlobalFilter((current) =>
        typeof updater === 'function' ? updater(current) : updater
      )
      setPagination((current) => ({ ...current, pageIndex: 0 }))
    },
    pagination,
    onPaginationChange: setPagination,
    manualPagination: true,
    manualFiltering: true,
    totalCount: applications.data?.total ?? 0,
    getRowId: (row) => row.id,
  })

  const action = (value: RegistrationApplicationAction) => {
    if (selected) review.mutate({ id: selected.id, action: value })
  }

  return (
    <>
      {applications.isError && (
        <Alert variant='destructive'>
          <AlertDescription>
            {t('Failed to load applications')}
          </AlertDescription>
        </Alert>
      )}
      <DataTablePage
        table={table}
        columns={columns}
        isLoading={applications.isLoading}
        isFetching={applications.isFetching}
        emptyTitle={t('No applications found')}
        skeletonKeyPrefix='registration-code-applications'
        toolbarProps={{
          searchPlaceholder: t('Filter by email...'),
          searchDebounceMs: 500,
          filters: [
            {
              columnId: 'status',
              title: t('Status'),
              options: Object.entries(statusLabels).map(([value, label]) => ({
                value,
                label,
              })),
              singleSelect: true,
            },
          ],
          preActions: (
            <Button
              variant='outline'
              size='sm'
              onClick={() => void applications.refetch()}
              disabled={applications.isFetching}
              aria-busy={applications.isFetching}
            >
              <RefreshCw
                className={applications.isFetching ? 'animate-spin' : undefined}
                aria-hidden='true'
              />
              {t('Refresh')}
            </Button>
          ),
        }}
      />
      {selected && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !review.isPending) setSelected(null)
          }}
          title={t('Registration code application')}
          description={selected.email}
          contentHeight='auto'
          footer={
            <>
              <Button
                variant='outline'
                disabled={review.isPending}
                onClick={() => setSelected(null)}
              >
                {t('Close')}
              </Button>
              {selected.status === 'pending' && (
                <>
                  <Button
                    variant='destructive'
                    disabled={review.isPending}
                    onClick={() => action('reject')}
                  >
                    {t('Reject')}
                  </Button>
                  <Button
                    disabled={review.isPending}
                    onClick={() => action('approve')}
                  >
                    {t('Approve and send code')}
                  </Button>
                </>
              )}
              {(selected.status === 'send_failed' ||
                selected.status === 'sending') && (
                <Button
                  disabled={review.isPending}
                  onClick={() => action('resend')}
                >
                  {t('Resend email')}
                </Button>
              )}
            </>
          }
        >
          <div className='space-y-4 text-sm'>
            <Badge variant='outline'>{statusLabels[selected.status]}</Badge>
            <div className='space-y-1'>
              <p className='font-medium'>{t('Application reason')}</p>
              <p className='bg-muted/50 rounded-md p-3 wrap-anywhere whitespace-pre-wrap'>
                {selected.purpose}
              </p>
            </div>
            {selected.reviewed_at > 0 && (
              <p className='text-muted-foreground'>
                {t('Reviewed by #{{id}} on {{date}}', {
                  id: formatNumber(selected.reviewed_by),
                  date: formatTimestamp(selected.reviewed_at),
                })}
              </p>
            )}
            {selected.sent_at > 0 && (
              <p className='text-muted-foreground'>
                {t('Email sent on {{date}}', {
                  date: formatTimestamp(selected.sent_at),
                })}
              </p>
            )}
          </div>
        </Dialog>
      )}
      {deleteTarget && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open && !remove.isPending) setDeleteTarget(null)
          }}
          title={t('Delete application')}
          desc={t(
            'This permanently deletes the application from {{email}}. Issued registration codes are not affected.',
            { email: deleteTarget.email }
          )}
          destructive
          isLoading={remove.isPending}
          confirmText={t('Delete')}
          handleConfirm={() => remove.mutate(deleteTarget.id)}
        />
      )}
    </>
  )
}
