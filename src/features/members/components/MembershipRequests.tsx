import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { queryKeys } from '@/lib/queryKeys'
import { Modal } from '@/shared/ui/Modal'
import type { Database } from '@/types/database.types'

type Functions = Database['public']['Functions']
type Request = Functions['list_membership_requests']['Returns'][number]
type Decision = Functions['decide_membership_request']['Args']

const requestsKey = ['membership-requests'] as const
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

const pageSize = 25

function useRequests(status: Request['status'], enabled = true) {
  return useInfiniteQuery({
    queryKey: [...requestsKey, status],
    enabled,
    staleTime: 0,
    refetchInterval: status === 'pending' ? 30_000 : false,
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, offset) =>
      lastPage.length === pageSize ? offset + pageSize : undefined,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('list_membership_requests', {
        request_status: status,
        page_offset: pageParam,
      })
      if (error) throw error
      return data
    },
  })
}

export function MembershipRequests() {
  const client = useQueryClient()
  const { hash, key } = useLocation()
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (hash === '#membership-requests') heading.current?.focus()
  }, [hash, key])
  const [showDeclined, setShowDeclined] = useState(false)
  const pending = useRequests('pending')
  const declined = useRequests('declined', showDeclined)
  const [selected, setSelected] = useState<{ request: Request; decision: Decision['decision'] }>()
  const [notify, setNotify] = useState(false)
  const [feedback, setFeedback] = useState('')
  const review = useMutation({
    mutationFn: async (decision: Decision) => {
      const { data, error } = await supabase.rpc('decide_membership_request', decision)
      if (error) {
        throw new Error(error.message)
      }
      return data
    },
    onSuccess: (status) => {
      setFeedback(status === 'approved' ? 'Membership approved.' : 'Request declined.')
      setSelected(undefined)
      void client.invalidateQueries({ queryKey: queryKeys.volunteers.all() })
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: requestsKey })
    },
  })

  function select(request: Request, decision: Decision['decision']) {
    review.reset()
    setNotify(false)
    setFeedback('')
    setSelected({ request, decision })
  }

  function list(items: Request[]) {
    return (
      <ul className="divide-y divide-warm-green-950/10">
        {items.map((request) => (
          <li
            key={request.id}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3"
          >
            <div className="min-w-0">
              <p className="wrap-anywhere font-medium">{request.name}</p>
              <p className="wrap-anywhere text-sm">{request.email}</p>
              <p className="text-sm text-warm-green-800">
                Requested {dateFormat.format(new Date(request.requested_at))}
                {request.reviewed_at &&
                  ` · Declined ${dateFormat.format(new Date(request.reviewed_at))}`}
              </p>
            </div>
            <div className="flex gap-4 text-sm font-medium">
              <button
                type="button"
                className="min-h-11 text-warm-green-800 underline"
                aria-label={`Approve ${request.name}`}
                onClick={() => {
                  select(request, 'approved')
                }}
              >
                Approve
              </button>
              {request.status === 'pending' && (
                <button
                  type="button"
                  className="min-h-11 text-burgundy-900 underline"
                  aria-label={`Decline ${request.name}`}
                  onClick={() => {
                    select(request, 'declined')
                  }}
                >
                  Decline
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    )
  }

  function pages(requests: ReturnType<typeof useRequests>, emptyMessage: string) {
    const items = requests.data?.pages.flat() ?? []
    return (
      <>
        {requests.isLoading && <p role="status">Loading requests…</p>}
        {requests.isError && (
          <div role="alert">
            Could not load membership requests.{' '}
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => void requests.refetch()}
            >
              Retry
            </button>
          </div>
        )}
        {items.length > 0 ? list(items) : requests.isSuccess && <p>{emptyMessage}</p>}
        {requests.hasNextPage && (
          <button
            type="button"
            className="min-h-11 underline"
            disabled={requests.isFetching}
            onClick={() => void requests.fetchNextPage()}
          >
            Load more requests
          </button>
        )}
      </>
    )
  }

  return (
    <section
      id="membership-requests"
      className="space-y-3 rounded-lg border border-warm-green-950/15 bg-white p-4"
    >
      <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold text-warm-green-950">
        Membership requests
      </h2>
      {feedback && (
        <p role="status" className="text-sm">
          {feedback}
        </p>
      )}
      {pages(pending, 'No pending requests.')}
      <details
        onToggle={(event) => {
          setShowDeclined(event.currentTarget.open)
        }}
      >
        <summary className="cursor-pointer py-2 font-medium">Declined requests</summary>
        {showDeclined && pages(declined, 'No declined requests.')}
      </details>
      {selected && (
        <Modal
          title={selected.decision === 'approved' ? 'Approve membership?' : 'Decline membership?'}
          onClose={() => {
            if (!review.isPending) setSelected(undefined)
          }}
        >
          <div className="space-y-4 p-4">
            <p className="wrap-anywhere">
              {selected.request.name} ({selected.request.email})
            </p>
            {selected.decision === 'declined' && (
              <div className="space-y-1">
                <label className="flex min-h-11 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={notify}
                    aria-describedby="decline-notification-help"
                    onChange={(event) => {
                      setNotify(event.target.checked)
                    }}
                  />
                  Notify applicant
                </label>
                <p id="decline-notification-help" className="text-sm text-warm-green-800">
                  Send a push to the applicant if they enabled iOS notifications. They can see the
                  decision when they check their status either way.
                </p>
              </div>
            )}
            {review.isError && (
              <p role="alert" className="text-burgundy-900">
                {review.error.message}
              </p>
            )}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                className="min-h-11 px-3 underline"
                disabled={review.isPending}
                onClick={() => {
                  setSelected(undefined)
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="min-h-11 rounded-lg bg-warm-green-800 px-4 text-white disabled:opacity-50"
                disabled={review.isPending}
                onClick={() => {
                  review.mutate({
                    request_id: selected.request.id,
                    expected_status: selected.request.status,
                    expected_email: selected.request.email,
                    decision: selected.decision,
                    notify_applicant: notify,
                  })
                }}
              >
                {selected.decision === 'approved' ? 'Approve' : 'Decline'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
