import { useEffect, useRef, useState } from 'react'
import { getAttachmentPreview } from '../services/attachments'
import type { QueryAttachment } from '../types/queries'
import { Icon } from './ui/Icon'

interface QueryAttachmentButtonProps {
  file: QueryAttachment
  token?: string
  comment?: boolean
}

type Preview = 'loading' | 'error' | { url: string; pdf: boolean }

export function QueryAttachmentButton({ file, token, comment }: QueryAttachmentButtonProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const open = preview !== null
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!open || !token) return
    if (!dialog.current?.open) dialog.current?.showModal()
    const controller = new AbortController()
    let url: string | undefined
    getAttachmentPreview(token, file.fileName, controller.signal, file.isPdf ? 'download' : 'photopreview').then((blob) => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(blob)
      setPreview({ url, pdf: blob.type === 'application/pdf' })
    }).catch(() => {
      if (!controller.signal.aborted) setPreview('error')
    })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [open, file, token, attempt])

  const ready = preview && typeof preview === 'object' ? preview : null
  return (
    <>
      <button type="button" className={comment ? 'query-message-attachment' : 'query-attachment-name'}
        aria-haspopup="dialog" disabled={!file.fileName || !token}
        onClick={() => setPreview('loading')}>
        <Icon name="file" size={14} />
        {comment ? file.name : `Attached: ${file.name}`}
      </button>
      {open && <dialog className="query-preview" ref={dialog} aria-label={`Preview of ${file.name}`}
        onClose={() => setPreview(null)}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
        <header>
          <Icon name="file" size={18} />
          <strong title={file.name}>{file.name}</strong>
          <a className="query-preview-download" href={ready?.url} download={file.name} aria-disabled={!ready}>
            <Icon name="download" size={16} /> Download
          </a>
          <button type="button" className="query-preview-close" aria-label="Close preview" onClick={() => dialog.current?.close()}>
            <Icon name="x" size={19} />
          </button>
        </header>
        <div className="query-preview-body">
          {preview === 'loading' && <span role="status">Loading attachment…</span>}
          {preview === 'error' && (
            <div role="alert">
              Unable to preview this attachment.
              <button type="button" className="query-view-button" onClick={() => {
                setPreview('loading')
                setAttempt((value) => value + 1)
              }}>Retry</button>
            </div>
          )}
          {ready && (ready.pdf
            ? <iframe src={ready.url} title={file.name} />
            : <img src={ready.url} alt={file.name} onError={() => setPreview('error')} />)}
        </div>
      </dialog>}
    </>
  )
}
