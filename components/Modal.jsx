import { Dialog } from '@headlessui/react'
import { XMarkIcon } from '@heroicons/react/24/outline'

export default function Modal ({ open, setOpen, children, theme }) {
  return (
    <Dialog
      as='div'
      className={`modal theme--${theme}`}
      open={open}
      onClose={setOpen}
    >
      <Dialog.Panel className='modal__content'>
        <button
          type='button'
          className='modal__close'
          onClick={() => setOpen(false)}
          aria-label='Close'
        >
          <XMarkIcon className='modal__close-icon' aria-hidden='true' />
        </button>

        <div className='modal__body'>{children}</div>

        <div className='modal__footer'>
          <button
            type='button'
            className='button button--primary'
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        </div>
      </Dialog.Panel>
    </Dialog>
  )
}
