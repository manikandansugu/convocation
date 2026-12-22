import { useEffect, useRef, useState } from 'react'
import { QueryAttachmentButton } from '../components/QueryAttachmentButton'
import { Icon } from '../components/ui/Icon'
import type { StudentQuery } from '../types/queries'
import type { Student } from '../types/registration'
import {
  getConvocationQueryById, getConvocationQueryComments, getQueryCategories, queryAttachmentType,
  reopenConvocationQuery, saveConvocationComment,
  type ConvocationQueryRecord, type NewConvocationQuery, type QueryCategory,
} from '../services/queries'

type TicketView =
  | { id: string; state: 'loading' | 'error' }
  | { id: string; state: 'ready'; record: ConvocationQueryRecord; update?: 'saving' | 'success' | 'error' }

interface QueriesPageProps {
  queries: StudentQuery[]
  token?: string
  studentId?: number
  student: Pick<Student, 'name' | 'photoUrl'>
  userId?: number
  onQueryChange: (query: StudentQuery) => void
  loading?: boolean
  error?: string
  onRetry?: () => void
  onSubmitQuery: (query: NewConvocationQuery) => Promise<void>
  showQueryForm: boolean
  onCloseQueryForm: () => void
  guestEnabled?: boolean
}

const ATTACHMENT_ACCEPT = '.png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf'
const ticketLabel = (query: StudentQuery) => {
  const id = query.ticketId || query.id
  return /^q/i.test(id) ? id : `Q${id}`
}

export function QueriesPage({
  queries, token, studentId, student, userId, onQueryChange, loading = false, error = '', onRetry,
  onSubmitQuery, showQueryForm, onCloseQueryForm, guestEnabled = true,
}: QueriesPageProps) {
  const [category, setCategory] = useState('')
  const [categoryState, setCategoryState] = useState<{
    token?: string; items: QueryCategory[]; loaded: boolean; error: string
  }>({ items: [], loaded: false, error: '' })
  const [categoryRetry, setCategoryRetry] = useState(0)
  useEffect(() => {
    if (!showQueryForm || !token) return
    const controller = new AbortController()
    getQueryCategories(token, controller.signal).then((items) => {
      if (!controller.signal.aborted) setCategoryState({ token, items, loaded: true, error: '' })
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setCategoryState({
        token, items: [], loaded: true,
        error: error instanceof Error ? error.message : 'Unable to load query categories.',
      })
    })
    return () => controller.abort()
  }, [token, showQueryForm, categoryRetry])
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [attachment, setAttachment] = useState<File | null>(null)
  const [attachmentInputKey, setAttachmentInputKey] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({})
  const [view, setView] = useState<TicketView | null>(null)
  const [commentsState, setCommentsState] = useState<'loading' | 'ready' | 'error' | 'saved'>('loading')
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string>()
  const detailRequest = useRef<AbortController | null>(null)
  useEffect(() => () => detailRequest.current?.abort(), [])
  const [replyAttachment, setReplyAttachment] = useState<File | null>(null)
  const [replyError, setReplyError] = useState('')
  const [sendingReply, setSendingReply] = useState(false)
  const [replyAttachmentInputKey, setReplyAttachmentInputKey] = useState(0)
  const categoriesLoading = Boolean(token) && (categoryState.token !== token || !categoryState.loaded)
  const categoryError = !token ? 'Please sign in again to load query categories.'
    : categoryState.token === token ? categoryState.error : ''
  const queryCategories = categoryState.token === token
    ? categoryState.items.filter((item) => guestEnabled || item.lookup_value.toLowerCase() !== 'guest pass') : []
  const selectedCategory = queryCategories.find((item) => String(item.lookup_id) === category)

  const selectedQuery = view?.state === 'ready' ? queries.find((query) => query.id === view.id) : undefined
  const commentCount = selectedQuery?.messages.length ?? 0
  const commentLabel = commentCount ? `${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}` : ''
  const queryName = view?.state === 'ready' ? view.record.student_name?.trim() : ''
  const studentName = queryName || student.name?.trim() || 'Student'
  const initials = studentName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const studentAvatar = (
    <span className="query-student-avatar" title={studentName}>
      {student.photoUrl && student.photoUrl !== failedPhotoUrl
        ? <img src={student.photoUrl} alt={studentName} onError={() => setFailedPhotoUrl(student.photoUrl)} />
        : initials}
    </span>
  )
  const canReopen = selectedQuery?.status === 'Responded' || selectedQuery?.status === 'Resolved'
  const updating = view?.state === 'ready' && view.update === 'saving'

  const closeTicket = () => {
    detailRequest.current?.abort()
    setView(null)
    setReplyAttachment(null)
    setReplyError('')
  }

  const loadComments = async (query: StudentQuery, afterSave = false) => {
    const signal = detailRequest.current?.signal
    if (!signal || signal.aborted) return
    setCommentsState('loading')
    try {
      if (!token || !userId) throw new Error('Missing student session.')
      const messages = await getConvocationQueryComments(token, Number(query.id), userId, signal)
      if (signal.aborted) return
      if (afterSave && messages.length < query.messages.length) {
        setCommentsState('saved')
        return
      }
      onQueryChange({ ...query, messages, replyCount: messages.length })
      setCommentsState('ready')
    } catch {
      if (!signal.aborted) setCommentsState(afterSave ? 'saved' : 'error')
    }
  }

  const viewQuery = async (id: string) => {
    detailRequest.current?.abort()
    const controller = new AbortController()
    detailRequest.current = controller
    setView({ id, state: 'loading' })
    try {
      if (!token || !studentId) throw new Error('Missing student session.')
      const { record, query } = await getConvocationQueryById(token, studentId, id, controller.signal)
      if (controller.signal.aborted) return
      onQueryChange(query)
      setView({ id, state: 'ready', record })
      void loadComments(query)
    } catch {
      if (!controller.signal.aborted) setView({ id, state: 'error' })
    }
  }

  const reopenQuery = async () => {
    if (view?.state !== 'ready' || !selectedQuery || !canReopen || updating || !token || !userId) return
    setView({ ...view, update: 'saving' })
    try {
      const query = await reopenConvocationQuery(token, userId, view.record)
      onQueryChange({ ...selectedQuery, status: query.status })
      setView((current) => current?.id === view.id ? { ...view, update: 'success' } : current)
    } catch {
      setView((current) => current?.id === view.id ? { ...view, update: 'error' } : current)
    }
  }

  const submitQuery = async () => {
    if (submitting || categoriesLoading || categoryError || !selectedCategory || !subject.trim() || !message.trim()) return
    setSubmitting(true)
    setSubmitError('')
    try {
      await onSubmitQuery({ categoryId: selectedCategory.lookup_id, subject: subject.trim(), description: message.trim(), attachment: attachment ?? undefined })
      setCategory('')
      setSubject('')
      setMessage('')
      setAttachment(null)
      setAttachmentInputKey((key) => key + 1)
      closeTicket()
      onCloseQueryForm()
      setSubmitted(true)
      window.setTimeout(() => setSubmitted(false), 3000)
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to submit your query. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const clearReply = (queryId: string) => {
    setReplyDrafts((drafts) => ({ ...drafts, [queryId]: '' }))
    setReplyAttachment(null)
    setReplyError('')
    setReplyAttachmentInputKey((key) => key + 1)
  }

  const submitReply = async (query: StudentQuery) => {
    const body = replyDrafts[query.id]?.trim() || ''
    if (sendingReply || updating || commentsState === 'loading' || (!body && !replyAttachment)) return
    setSendingReply(true)
    setReplyError('')
    try {
      if (!token || !userId) throw new Error('Please sign in again to send your reply.')
      const saved = await saveConvocationComment(token, Number(query.id), userId, body || 'Attachment shared.', replyAttachment ?? undefined)
      const updated = { ...query, messages: [...query.messages, saved], replyCount: (query.replyCount ?? 0) + 1 }
      onQueryChange(updated)
      clearReply(query.id)
      void loadComments(updated, true)
    } catch (error) {
      setReplyError(error instanceof Error && !(error instanceof TypeError || error instanceof DOMException)
        ? error.message : 'Unable to send your reply. Please check your connection and try again.')
    } finally {
      setSendingReply(false)
    }
  }

  return (
    <div className="page queries-page prototype-page">
      {showQueryForm && (
        <section className="panel query-form-panel">
          <div className="panel-header">
            <div><p className="eyebrow">NEW QUERY</p><h2>Queries & Support</h2></div>
            <span className="query-response-time"><Icon name="clock" size={14} /> Response within 1 working day</span>
          </div>
          <div className="query-form-grid">
            <div>
              <label><span>Query category</span><select value={selectedCategory?.lookup_id ?? ''} required disabled={submitting || categoriesLoading || Boolean(categoryError) || !queryCategories.length} onChange={(event) => setCategory(event.target.value)}>
                <option value="" disabled>{categoriesLoading ? 'Loading categories…' : !queryCategories.length ? 'No categories available' : 'Select query category'}</option>
                {queryCategories.map((item) => <option key={item.lookup_id} value={item.lookup_id}>{item.lookup_value}</option>)}
              </select></label>
              {categoryError && <div><p role="alert">{categoryError}</p><button type="button" disabled={!token} onClick={() => {
                setCategoryState({ token, items: [], loaded: false, error: '' })
                setCategoryRetry((value) => value + 1)
              }}>Retry categories</button></div>}
            </div>
            <label>
              <span>Attach photo or file (optional)</span>
              <div className="query-attachment-input">
                <Icon name="file" size={16} />
                <input key={attachmentInputKey} type="file" disabled={submitting} accept={ATTACHMENT_ACCEPT} onChange={(event) => {
                  const file = event.target.files?.[0] ?? null
                  if (file && !queryAttachmentType(file)) {
                    setAttachment(null)
                    event.target.value = ''
                    setSubmitError('Choose a PNG, JPEG or PDF file only.')
                    return
                  }
                  setAttachment(file)
                  setSubmitError('')
                }} />
              </div>
              {attachment && <span className="query-attachment-name">{attachment.name} ({Math.ceil(attachment.size / 1024)} KB) <button type="button" disabled={submitting} onClick={(event) => {
                event.preventDefault()
                setAttachment(null)
                setAttachmentInputKey((key) => key + 1)
                setSubmitError('')
              }}>Remove</button></span>}
            </label>
            <label className="query-form-full"><span>Subject</span><input disabled={submitting} value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Briefly describe your issue" /></label>
            <label className="query-form-full"><span>Query or issue</span><textarea disabled={submitting} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Provide the details required for the administrator to assist you…" rows={6} /></label>
          </div>
          {submitError && <p role="alert">{submitError}</p>}
          <div className="query-form-footer">
            <p><Icon name="mail" size={15} /> The administrator’s reply will be recorded here and communicated by email.</p>
            <button type="button" disabled={submitting || categoriesLoading || Boolean(categoryError) || !selectedCategory || !subject.trim() || !message.trim()} onClick={submitQuery}>{submitting ? 'Submitting…' : 'Submit query'} <Icon name="arrow" size={16} /></button>
          </div>
        </section>
      )}

      {submitted && <div className="query-submitted"><Icon name="check" size={17} /> Your query was submitted successfully.</div>}

      {!showQueryForm && view && (
        <section className="query-ticket-page">
          <div className="query-ticket-page-heading">
            <button type="button" onClick={closeTicket} disabled={updating || sendingReply}><Icon name="chevron" size={16} /> Back to Support History</button>
            {selectedQuery && (
              <label className="query-status-control">
                Status
                <select
                  className={`query-ticket-status ${selectedQuery.status.toLowerCase()}`}
                  value={selectedQuery.status}
                  disabled={!canReopen || updating || sendingReply || commentsState === 'loading' || !userId}
                  onChange={(event) => { if (event.target.value === 'reopen') void reopenQuery() }}
                >
                  <option value={selectedQuery.status}>{updating ? 'Reopening…' : selectedQuery.status}</option>
                  {canReopen && <option value="reopen">Reopen</option>}
                </select>
              </label>
            )}
          </div>

          {view.state === 'loading' && <div className="panel query-detail-notice" role="status">Loading query…</div>}
          {view.state === 'error' && (
            <div className="panel query-detail-notice" role="alert">
              Unable to load this query.
              <button type="button" className="query-view-button" onClick={() => void viewQuery(view.id)}>Retry</button>
            </div>
          )}
          {view.state === 'ready' && view.update === 'success' && (
            <div className="query-submitted" role="status"><Icon name="check" size={17} /> Query reopened and pending review.</div>
          )}
          {view.state === 'ready' && view.update === 'error' && (
            <div className="panel query-detail-notice" role="alert">Unable to reopen this query. Please try again.</div>
          )}
          {selectedQuery && (
          <article className="panel query-ticket-detail-panel">
            <header className="query-ticket-detail-header">
              <div>
                <div className="query-ticket-detail-meta"><span className="query-ticket-id">{ticketLabel(selectedQuery)}</span><span className="query-ticket-category">{selectedQuery.category}</span></div>
                <h2>{selectedQuery.subject}</h2>
                {selectedQuery.description && <p className="query-description">{selectedQuery.description}</p>}
                {selectedQuery.email && <p>Responses sent to {selectedQuery.email}</p>}
                {selectedQuery.attachments?.map((file, index) => (
                  <QueryAttachmentButton key={`${file.fileName}-${index}`} file={file} token={token} />
                ))}
              </div>
              {commentLabel && <span>{commentLabel}</span>}
            </header>

            <div className="query-conversation">
              {commentsState === 'loading' && <div role="status">Loading comments…</div>}
              {(commentsState === 'error' || commentsState === 'saved') && (
                <div className="query-detail-notice" role="alert">
                  {commentsState === 'saved' ? 'Reply saved. The conversation has not refreshed yet.' : 'Unable to load comments.'}
                  <button type="button" className="query-view-button" disabled={sendingReply || updating}
                    onClick={() => void loadComments(selectedQuery, commentsState === 'saved')}>Refresh comments</button>
                </div>
              )}
              {commentLabel && <div className="query-comment-count">Conversation · {commentLabel}</div>}
              {selectedQuery.messages.map((item) => (
                <div className={`query-message ${item.sender === 'Administrator' ? 'admin' : 'student'}`} key={item.id}>
                  {item.sender === 'Student' ? studentAvatar : <span className="query-message-avatar"><Icon name="shield" size={15} /></span>}
                  <div>
                    <div><strong>{item.sender === 'Student' ? studentName : item.senderName || item.sender}</strong><span>{item.channel === 'Email' && <Icon name="mail" size={12} />} {item.channel} · {item.sentAt}</span></div>
                    {item.body && <p>{item.body}</p>}
                    {item.attachments?.map((file, index) => (
                      <QueryAttachmentButton key={`${file.fileName}-${index}`} file={file} token={token} comment />
                    ))}
                  </div>
                </div>
              ))}

              <div className="query-reply-composer active" aria-busy={sendingReply}>
                {studentAvatar}
                <div>
                  <textarea rows={3} disabled={sendingReply} value={replyDrafts[selectedQuery.id] || ''} placeholder="Add a reply…" aria-label={`Reply to ${selectedQuery.subject}`} onChange={(event) => setReplyDrafts((drafts) => ({ ...drafts, [selectedQuery.id]: event.target.value }))} />
                  <div className="query-reply-toolbar">
                    <label className="query-reply-attachment-button">
                      <input key={replyAttachmentInputKey} type="file" disabled={sendingReply} accept={ATTACHMENT_ACCEPT} onChange={(event) => {
                        const file = event.target.files?.[0] ?? null
                        if (file && !queryAttachmentType(file)) {
                          setReplyAttachment(null)
                          event.target.value = ''
                          setReplyError('Choose a PNG, JPEG or PDF file only.')
                          return
                        }
                        setReplyAttachment(file)
                        setReplyError('')
                      }} />
                      <Icon name="file" size={14} /> {replyAttachment ? replyAttachment.name : 'Attach photo or file'}
                    </label>
                    <div className="query-reply-actions">
                      <button type="button" className="query-reply-cancel" disabled={sendingReply} onClick={() => clearReply(selectedQuery.id)}>Cancel</button>
                      <button type="button" className="query-reply-submit" disabled={sendingReply || updating || commentsState === 'loading' || (!replyDrafts[selectedQuery.id]?.trim() && !replyAttachment)} onClick={() => void submitReply(selectedQuery)}>
                        {sendingReply ? 'Sending…' : 'Reply'}
                      </button>
                    </div>
                  </div>
                  {replyError && <p role="alert">{replyError}</p>}
                </div>
              </div>
            </div>
          </article>
          )}
        </section>
      )}

      {!showQueryForm && !view && (
        <section className="query-history-section standalone">
          <div className="query-history-heading"><div><p className="eyebrow">MY QUERIES</p><h2>Support History</h2></div><span>{queries.length} tickets</span></div>
          <div className="query-ticket-table-wrap panel">
            <table className="query-ticket-table">
              <thead><tr><th>Ticket ID</th><th>Subject</th><th>Category</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={5} role="status">Loading support history…</td></tr>
                  : error ? <tr><td colSpan={5}><span role="alert">{error}</span> <button type="button" className="query-view-button" onClick={onRetry}>Retry</button></td></tr>
                  : queries.length === 0 ? <tr><td colSpan={5}>No queries submitted yet.</td></tr>
                  : queries.map((query) => (
                  <tr className="query-table-row" key={query.id}>
                    <td><span className="query-ticket-id">{ticketLabel(query)}</span></td>
                    <td><strong className="query-table-subject">{query.subject}</strong></td>
                    <td><span className="query-ticket-category">{query.category}</span></td>
                    <td><span className={`query-ticket-status ${query.status.toLowerCase()}`}>{query.status}</span></td>
                    <td><button type="button" className="query-view-button" onClick={() => void viewQuery(query.id)}>View <Icon name="arrow" size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
