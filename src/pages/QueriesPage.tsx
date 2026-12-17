import { useEffect, useState } from 'react'
import { Icon } from '../components/ui/Icon'
import type { StudentQuery } from '../types/queries'
import { getQueryCategories, type NewConvocationQuery, type QueryCategory } from '../services/queries'

interface QueriesPageProps {
  queries: StudentQuery[]
  token?: string
  loading?: boolean
  error?: string
  onRetry?: () => void
  onSubmitQuery: (query: NewConvocationQuery) => Promise<void>
  onReplyQuery: (queryId: string, body: string, attachmentName?: string) => void
  showQueryForm: boolean
  onCloseQueryForm: () => void
  guestEnabled?: boolean
}

const ATTACHMENT_ACCEPT = '.png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf'
const isSupportedAttachment = (file: File) => {
  const extension = file.name.split('.').pop()?.toLowerCase()
  const expectedType = extension === 'png' ? 'image/png'
    : extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg'
      : extension === 'pdf' ? 'application/pdf' : null
  return expectedType !== null && (!file.type || file.type === expectedType)
}

export function QueriesPage({ queries, token, loading = false, error = '', onRetry, onSubmitQuery, onReplyQuery, showQueryForm, onCloseQueryForm, guestEnabled = true }: QueriesPageProps) {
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
  const [selectedQueryId, setSelectedQueryId] = useState<string | null>(null)
  const [replyAttachment, setReplyAttachment] = useState<File | null>(null)
  const [replyAttachmentError, setReplyAttachmentError] = useState('')
  const [replyAttachmentInputKey, setReplyAttachmentInputKey] = useState(0)
  const categoriesLoading = Boolean(token) && (categoryState.token !== token || !categoryState.loaded)
  const categoryError = !token ? 'Please sign in again to load query categories.'
    : categoryState.token === token ? categoryState.error : ''
  const queryCategories = categoryState.token === token
    ? categoryState.items.filter((item) => guestEnabled || item.lookup_value.toLowerCase() !== 'guest pass') : []
  const selectedCategory = queryCategories.find((item) => String(item.lookup_id) === category)

  const selectedQuery = queries.find((query) => query.id === selectedQueryId)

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
      setSelectedQueryId(null)
      onCloseQueryForm()
      setSubmitted(true)
      window.setTimeout(() => setSubmitted(false), 3000)
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to submit your query. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const submitReply = (queryId: string) => {
    const body = replyDrafts[queryId]?.trim() || ''
    if (!body && !replyAttachment) return
    onReplyQuery(queryId, body || 'Attachment shared.', replyAttachment?.name)
    setReplyDrafts((drafts) => ({ ...drafts, [queryId]: '' }))
    setReplyAttachment(null)
    setReplyAttachmentInputKey((key) => key + 1)
  }

  const clearReply = (queryId: string) => {
    setReplyDrafts((drafts) => ({ ...drafts, [queryId]: '' }))
    setReplyAttachment(null)
    setReplyAttachmentInputKey((key) => key + 1)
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
                <input key={attachmentInputKey} type="file" disabled={submitting} accept={ATTACHMENT_ACCEPT} aria-describedby="query-attachment-help" onChange={(event) => {
                  const file = event.target.files?.[0] ?? null
                  if (file && !isSupportedAttachment(file)) {
                    setAttachment(null)
                    event.target.value = ''
                    setSubmitError('Choose a PNG, JPEG or PDF file only.')
                    return
                  }
                  setAttachment(file)
                  setSubmitError('')
                }} />
              </div>
              <small id="query-attachment-help">PNG, JPEG or PDF only. File upload integration is pending.</small>
              {attachment && <span className="query-attachment-name">{attachment.name} ({Math.ceil(attachment.size / 1024)} KB) <button type="button" disabled={submitting} onClick={(event) => {
                event.preventDefault()
                setAttachment(null)
                setAttachmentInputKey((key) => key + 1)
                setSubmitError('')
              }}>Remove</button></span>}
            </label>
            <label className="query-form-full"><span>Subject</span><input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Briefly describe your issue" /></label>
            <label className="query-form-full"><span>Query or issue</span><textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Provide the details required for the administrator to assist you…" rows={6} /></label>
          </div>
          {submitError && <p role="alert">{submitError}</p>}
          <div className="query-form-footer">
            <p><Icon name="mail" size={15} /> The administrator’s reply will be recorded here and communicated by email.</p>
            <button type="button" disabled={submitting || categoriesLoading || Boolean(categoryError) || !selectedCategory || !subject.trim() || !message.trim()} onClick={submitQuery}>{submitting ? 'Submitting…' : 'Submit query'} <Icon name="arrow" size={16} /></button>
          </div>
        </section>
      )}

      {submitted && <div className="query-submitted"><Icon name="check" size={17} /> Your query was submitted successfully.</div>}

      {!showQueryForm && selectedQuery && (
        <section className="query-ticket-page">
          <div className="query-ticket-page-heading">
            <button type="button" onClick={() => setSelectedQueryId(null)}><Icon name="chevron" size={16} /> Back to Support History</button>
            <span className={`query-ticket-status ${selectedQuery.status.toLowerCase()}`}>{selectedQuery.status}</span>
          </div>

          <article className="panel query-ticket-detail-panel">
            <header className="query-ticket-detail-header">
              <div>
                <div className="query-ticket-detail-meta"><span className="query-ticket-id">{selectedQuery.ticketId || selectedQuery.id}</span><span className="query-ticket-category">{selectedQuery.category}</span></div>
                <h2>{selectedQuery.subject}</h2>
                <p>Raised {selectedQuery.createdAt}{selectedQuery.email && ` · Responses sent to ${selectedQuery.email}`}</p>
                {selectedQuery.attachmentName && <span className="query-attachment-name"><Icon name="file" size={13} /> Attached: {selectedQuery.attachmentName}</span>}
              </div>
              <span>{selectedQuery.messages.length} {selectedQuery.messages.length === 1 ? 'comment' : 'comments'}</span>
            </header>

            <div className="query-conversation">
              <div className="query-comment-count">Conversation · {selectedQuery.messages.length} {selectedQuery.messages.length === 1 ? 'comment' : 'comments'}</div>
              {selectedQuery.messages.map((item) => (
                <div className={`query-message ${item.sender === 'Administrator' ? 'admin' : 'student'}`} key={item.id}>
                  <span className="query-message-avatar"><Icon name={item.sender === 'Administrator' ? 'shield' : 'user'} size={15} /></span>
                  <div>
                    <div><strong>{item.sender}</strong><span>{item.channel === 'Email' && <Icon name="mail" size={12} />} {item.channel} · {item.sentAt}</span></div>
                    <p>{item.body}</p>
                    {item.attachmentName && <span className="query-message-attachment"><Icon name="file" size={13} /> {item.attachmentName}</span>}
                  </div>
                </div>
              ))}

              <div className="query-reply-composer active">
                <span className="query-reply-avatar">AM</span>
                <div>
                  <textarea rows={3} value={replyDrafts[selectedQuery.id] || ''} placeholder="Add a reply…" aria-label={`Reply to ${selectedQuery.subject}`} onChange={(event) => setReplyDrafts((drafts) => ({ ...drafts, [selectedQuery.id]: event.target.value }))} />
                  <div className="query-reply-toolbar">
                    <label className="query-reply-attachment-button">
                      <input key={replyAttachmentInputKey} type="file" accept={ATTACHMENT_ACCEPT} onChange={(event) => {
                        const file = event.target.files?.[0] ?? null
                        if (file && !isSupportedAttachment(file)) {
                          setReplyAttachment(null)
                          event.target.value = ''
                          setReplyAttachmentError('Choose a PNG, JPEG or PDF file only.')
                          return
                        }
                        setReplyAttachment(file)
                        setReplyAttachmentError('')
                      }} />
                      <Icon name="file" size={14} /> {replyAttachment ? replyAttachment.name : 'Attach photo or file'}
                    </label>
                    <div className="query-reply-actions">
                      <button type="button" className="query-reply-cancel" onClick={() => clearReply(selectedQuery.id)}>Cancel</button>
                      <button type="button" className="query-reply-submit" disabled={!replyDrafts[selectedQuery.id]?.trim() && !replyAttachment} onClick={() => submitReply(selectedQuery.id)}>Reply</button>
                    </div>
                  </div>
                  {replyAttachmentError && <p role="alert">{replyAttachmentError}</p>}
                </div>
              </div>
            </div>
          </article>
        </section>
      )}

      {!showQueryForm && !selectedQuery && (
        <section className="query-history-section standalone">
          <div className="query-history-heading"><div><p className="eyebrow">MY QUERIES</p><h2>Support History</h2></div><span>{queries.length} tickets</span></div>
          <div className="query-ticket-table-wrap panel">
            <table className="query-ticket-table">
              <thead><tr><th>Ticket ID</th><th>Subject</th><th>Category</th><th>Raised</th><th>Status</th><th>Replies</th><th>Action</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={7} role="status">Loading support history…</td></tr>
                  : error ? <tr><td colSpan={7}><span role="alert">{error}</span> <button type="button" className="query-view-button" onClick={onRetry}>Retry</button></td></tr>
                  : queries.length === 0 ? <tr><td colSpan={7}>No queries submitted yet.</td></tr>
                  : queries.map((query) => (
                  <tr className="query-table-row" key={query.id}>
                    <td><span className="query-ticket-id">{query.ticketId || query.id}</span></td>
                    <td><strong className="query-table-subject">{query.subject}</strong></td>
                    <td><span className="query-ticket-category">{query.category}</span></td>
                    <td><span className="query-table-date">{query.createdAt}</span></td>
                    <td><span className={`query-ticket-status ${query.status.toLowerCase()}`}>{query.status}</span></td>
                    <td><span className="query-table-replies">{query.replyCount ?? query.messages.length}</span></td>
                    <td><button type="button" className="query-view-button" onClick={() => setSelectedQueryId(query.id)}>View <Icon name="arrow" size={14} /></button></td>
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
