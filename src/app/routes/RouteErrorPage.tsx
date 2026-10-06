import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'

export function RouteErrorPage() {
  const error = useRouteError()

  const title = isRouteErrorResponse(error)
    ? `${String(error.status)} ${error.statusText}`
    : 'Something went wrong'

  const message =
    isRouteErrorResponse(error) && typeof error.data === 'string'
      ? error.data
      : 'Please try again. If this keeps happening, contact an admin.'

  return (
    <div className="flex min-h-screen items-center justify-center bg-warm-green-cream px-4">
      <div className="w-full max-w-md rounded-2xl border border-warm-green-950/15 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-burgundy-900">Application Error</p>
        <h1 className="mt-2 text-2xl font-semibold text-warm-green-950">{title}</h1>
        <p className="mt-2 text-sm text-warm-green-800">{message}</p>

        <div className="mt-6 flex justify-center gap-3">
          <button
            onClick={() => {
              window.location.reload()
            }}
            className="rounded-lg bg-warm-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-warm-green-800"
          >
            Reload
          </button>
          <Link
            to="/"
            className="rounded-lg border border-warm-green-950/15 px-4 py-2 text-sm font-medium text-warm-green-800 hover:bg-warm-green-cream"
          >
            Go to Login
          </Link>
        </div>
      </div>
    </div>
  )
}
