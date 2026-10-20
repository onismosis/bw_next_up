// A single success-toast channel shared across features. UI stays decoupled
// from mutations: callers dispatch, the mounted SuccessToast listens.
export const TOAST_EVENT = 'app:toast'

export function showToast(message: string) {
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { message } }))
}
