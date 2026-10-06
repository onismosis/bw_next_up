import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-warm-green-cream px-4">
      <div className="w-full max-w-md rounded-2xl border border-warm-green-950/15 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-warm-green-800/70">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-warm-green-950">Page not found</h1>
        <p className="mt-2 text-sm text-warm-green-800">
          The page you requested does not exist or has been moved.
        </p>

        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/"
            className="rounded-lg bg-warm-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-warm-green-800"
          >
            Go to Login
          </Link>
          <Link
            to="/songs"
            className="rounded-lg border border-warm-green-950/15 px-4 py-2 text-sm font-medium text-warm-green-800 hover:bg-warm-green-cream"
          >
            Browse Songs
          </Link>
        </div>
      </div>
    </div>
  )
}
