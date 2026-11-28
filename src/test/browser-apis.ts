// jsdom exposes dialog elements without implementing the native modal API.
if (
  typeof HTMLDialogElement !== 'undefined' &&
  !Reflect.has(HTMLDialogElement.prototype, 'showModal')
) {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
}
