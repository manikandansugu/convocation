import type { QueryAttachment, QueryMessage, QueryStatus, StudentQuery } from '../types/queries'
import { API_BASE_URL } from './api'

export interface NewConvocationQuery {
  categoryId: number
  subject: string
  description: string
  attachment?: File
}

export interface QueryCategory {
  lookup_id: number
  lookup_value: string
}

const attachmentFileTypes = {
  'image/jpeg': '57',
  'application/pdf': '58',
  'image/png': '59',
} as const

interface UploadedQueryFile {
  originalFileName: string
  fileNameGUID: string
  fileType: string
  fileSize: number
}

export function queryAttachmentType(file: File) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  const expected = extension === 'png' ? 'image/png'
    : extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg'
      : extension === 'pdf' ? 'application/pdf' : null
  return expected && (!file.type || file.type === expected) ? expected : null
}

async function uploadQueryAttachment(token: string, file: File, createdBy: number) {
  const type = queryAttachmentType(file)
  if (!type) throw new Error('Choose a PNG, JPEG or PDF file only.')
  if (!file.size) throw new Error('The attachment is empty. Choose another file.')

  const body = new FormData()
  body.append('files', file, file.name)
  const response = await fetch(`${API_BASE_URL}/api/upload`, {
    method: 'POST',
    headers: { accept: 'application/json', Authorization: `Bearer ${token}` },
    body,
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error('Unable to upload the attachment. Please try again.')
  const files: unknown = await response.json().catch(() => null)
  const uploaded: UploadedQueryFile | undefined = Array.isArray(files) ? files[0] : undefined
  if (typeof uploaded?.fileNameGUID !== 'string' || !uploaded.fileNameGUID.trim()) {
    throw new Error('The upload did not return a file reference. Please try again.')
  }
  if (uploaded.fileType && uploaded.fileType !== 'application/octet-stream' && uploaded.fileType !== type) {
    throw new Error('The uploaded file type does not match the selected attachment.')
  }

  const guid = uploaded.fileNameGUID.trim()
  return {
    original_attachment_name: uploaded.originalFileName || file.name,
    attachment_file_type: attachmentFileTypes[type],
    attachment_size: Number.isSafeInteger(uploaded.fileSize) && uploaded.fileSize > 0 ? uploaded.fileSize : file.size,
    attachment_name_guid: guid,
    attachment_path: guid,
    created_by: createdBy,
    updated_by: 0,
  }
}

export async function getQueryCategories(token: string, signal?: AbortSignal): Promise<QueryCategory[]> {
  const response = await fetch(`${API_BASE_URL}/api/convocationlookup?lookupRefId=9`, {
    headers: { accept: '*/*', Authorization: `Bearer ${token}` }, signal,
  })
  if (!response.ok) throw new Error('Unable to load query categories. Please try again.')
  let data: unknown = await response.json()
  if (typeof data === 'string') data = JSON.parse(data)
  if (!Array.isArray(data)) throw new Error('Unable to read query categories.')
  return data.map((item: { lookup_id: number; lookup_value: string }) => {
    if (!Number.isSafeInteger(item.lookup_id) || item.lookup_id <= 0 || typeof item.lookup_value !== 'string' || !item.lookup_value.trim()) {
      throw new Error('Unable to read query categories.')
    }
    return { lookup_id: item.lookup_id, lookup_value: item.lookup_value }
  })
}

export async function saveConvocationQuery(
  token: string,
  studentId: string | number,
  query: NewConvocationQuery,
  createdBy: number,
): Promise<number> {
  const id = Number(studentId)
  if (!token || !Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(createdBy) || createdBy <= 0) {
    throw new Error('Please sign in again to submit your query.')
  }
  if (!query.subject.trim() || !query.description.trim()) {
    throw new Error('Enter a subject and query details.')
  }
  if (!Number.isSafeInteger(query.categoryId) || query.categoryId <= 0) {
    throw new Error('Select a query category.')
  }
  const attachments = query.attachment
    ? [{ upload_type_id: 1, ...await uploadQueryAttachment(token, query.attachment, createdBy) }]
    : []
  const payload = {
    query_id: 0,
    convocation_id: 1,
    student_id: id,
    category_id: query.categoryId,
    subject: query.subject.trim(),
    description: query.description.trim(),
    status_id: 33,
    is_admin_created: false,
    created_by: createdBy,
    updated_by: 0,
    attachments,
  }
  const body = JSON.stringify(payload, null, import.meta.env.DEV ? 2 : 0)
  if (import.meta.env.DEV) {
    console.log('Submit query payload', payload)
    console.log(body)
  }

  const response = await fetch(`${API_BASE_URL}/api/saveconvocationquery`, {
    method: 'POST',
    headers: {
      accept: 'text/plain', Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body,
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error('Unable to submit your query. Please try again.')
  const result = Number(await response.text())
  if (!Number.isSafeInteger(result) || result <= 0) {
    throw new Error('The query was not saved. Please try again.')
  }
  return result
}

export async function saveConvocationComment(
  token: string,
  queryId: number,
  userId: number,
  text: string,
  attachment?: File,
): Promise<QueryMessage> {
  if (!token || !Number.isSafeInteger(userId) || userId <= 0) {
    throw new Error('Please sign in again to send your reply.')
  }
  if (!Number.isSafeInteger(queryId) || queryId <= 0) throw new Error('Invalid query ID.')
  if (!text.trim() && !attachment) throw new Error('Enter a reply or attach a file.')

  const attachments = attachment
    ? [{ query_id: queryId, ...await uploadQueryAttachment(token, attachment, userId) }]
    : []
  const payload = {
    comment_id: 0,
    parent_comment_id: 1,
    query_id: queryId,
    commented_by: userId,
    comments_text: text.trim(),
    created_by: userId,
    updated_by: 0,
    attachments,
  }
  const response = await fetch(`${API_BASE_URL}/api/saveconvocationcomments`, {
    method: 'POST',
    headers: { accept: 'text/plain', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  })
  const result = response.ok ? Number(await response.text()) : 0
  if (!Number.isSafeInteger(result) || result <= 0) throw new Error('Unable to save your reply. Please try again.')
  return {
    id: `saved-${result}-${Date.now()}`,
    sender: 'Student',
    body: payload.comments_text,
    attachments: mapAttachments(attachments, queryId),
    sentAt: new Date().toLocaleString('en-IN'),
    channel: 'Portal',
  }
}

interface AttachmentRecord {
  query_id?: number | null
  original_attachment_name?: string | null
  attachment_name_guid?: string | null
  attachment_path?: string | null
  attachment_file_type?: string | null
  original_document_name?: string | null
  document_name_guid?: string | null
  document_path?: string | null
}

function mapAttachments(files: AttachmentRecord[] | null | undefined, queryId: number, commentId?: number): QueryAttachment[] {
  return (files ?? []).flatMap((file) => {
    if (!file) return []
    // For nested files the comments API returns the parent comment ID in query_id.
    if (file.query_id != null && Number(file.query_id) !== Number(queryId) && Number(file.query_id) !== commentId) return []
    const stored = file.attachment_name_guid?.trim() || file.attachment_path?.trim()
      || file.document_name_guid?.trim() || file.document_path?.trim()
    const fileName = stored?.split(/[/\\]/).pop() || ''
    const name = file.original_attachment_name?.trim() || file.original_document_name?.trim() || fileName
    if (!name) return []
    const isPdf = file.attachment_file_type === '58' || /\.pdf$/i.test(name) || /\.pdf$/i.test(fileName)
    return [{ name, fileName, isPdf }]
  })
}

export interface ConvocationQueryRecord {
  query_id: number
  student_id: number
  student_name?: string | null
  convocation_id?: number
  category_id: number
  status_id?: number
  is_admin_created?: boolean
  created_by?: number
  ticket_id: string | null
  query_category: string | null
  subject: string | null
  description: string | null
  query_status: string | null
  reply_count: number | null
  created_at?: string | null
  query_attachments?: AttachmentRecord[] | null
  attachments?: AttachmentRecord[] | null
}

// Convocation lookup group 10 uses Pending for tickets awaiting a response.
const PENDING_STATUS_ID = 35

function queryStatus(record: ConvocationQueryRecord): QueryStatus {
  const status = record.query_status?.trim().toLowerCase()
  if (status === 'resolved' || status === 'closed') return 'Resolved'
  if (status === 'responded' || status === 'replied') return 'Responded'
  if (status === 'pending' || status === 'reopened') return 'Pending'
  if (status === 'open') return 'Open'
  if (record.status_id === 33) return 'Responded'
  if (record.status_id === 34) return 'Resolved'
  if (record.status_id === PENDING_STATUS_ID) return 'Pending'
  return 'Open'
}

function mapQuery(record: ConvocationQueryRecord): StudentQuery {
  const id = String(record.query_id)
  const createdAt = record.created_at ? new Date(record.created_at).toLocaleString('en-IN') : '-'
  return {
    id,
    ticketId: record.ticket_id || id,
    category: record.query_category || '-',
    subject: record.subject || '-',
    description: record.description?.trim(),
    email: '',
    attachments: mapAttachments(record.query_attachments ?? record.attachments, record.query_id),
    status: queryStatus(record),
    createdAt,
    replyCount: record.reply_count ?? 0,
    messages: [],
  }
}

async function readQueryResponse(response: Response): Promise<unknown> {
  // Some endpoints return the JSON as a serialized string.
  const data: unknown = await response.json()
  return typeof data === 'string' ? JSON.parse(data) : data
}

export async function getConvocationQueries(
  token: string,
  studentId: string | number,
  signal?: AbortSignal,
): Promise<StudentQuery[]> {
  const url = new URL(`${API_BASE_URL}/api/convocationquery`)
  url.searchParams.set('pageNo', '0')
  url.searchParams.set('recordCount', '0')
  url.searchParams.set('studentID', String(studentId))
  const response = await fetch(url, {
    headers: { accept: '*/*', Authorization: `Bearer ${token}` },
    signal,
  })
  if (!response.ok) throw new Error('Unable to load support history. Please try again.')
  const data = await readQueryResponse(response)
  if (!Array.isArray(data)) throw new Error('Unable to read support history. Please try again.')
  return data.map(mapQuery)
}

export async function getConvocationQueryById(
  token: string, studentId: number, queryId: string, signal: AbortSignal,
) {
  if (!/^[1-9]\d*$/.test(queryId)) throw new Error('Invalid query ID.')
  const response = await fetch(`${API_BASE_URL}/api/convocationquerybyid/${queryId}`, {
    headers: { accept: 'application/json', Authorization: `Bearer ${token}` },
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  })
  if (!response.ok) throw new Error('Unable to load the query.')
  const data = await readQueryResponse(response)
  const record = (Array.isArray(data) ? data[0] : data) as ConvocationQueryRecord | null
  if (!record || String(record.query_id) !== queryId || Number(record.student_id) !== Number(studentId)) {
    throw new Error('Query not found for this student.')
  }
  if (import.meta.env.DEV) {
    console.log(`GET /api/convocationquerybyid/${queryId} response`, data)
  }
  return { record, query: mapQuery(record) }
}

interface CommentRecord {
  comment_id: number
  query_id: number
  commented_by: number
  commented_by_name: string | null
  comments_text: string | null
  commented_at: string | null
  comment_attachments: AttachmentRecord[] | null
}

function commentTime(value: string | null) {
  if (!value) return '-'
  // Preserve the API's day-first timestamps without parsing them as US dates.
  if (/^\d{2}-\d{2}-\d{4} /.test(value)) return value
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString('en-IN')
}

export async function getConvocationQueryComments(
  token: string, queryId: number, userId: number, signal: AbortSignal, commentId?: number,
): Promise<QueryMessage[]> {
  if (!token || !Number.isSafeInteger(queryId) || queryId <= 0) throw new Error('Invalid query.')
  const url = new URL('/api/convocationquerycomments', API_BASE_URL)
  url.searchParams.set('queryid', String(queryId))
  if (commentId != null) url.searchParams.set('commentid', String(commentId))
  const response = await fetch(url, {
    headers: { accept: 'application/json', Authorization: `Bearer ${token}` },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  if (!response.ok) throw new Error('Unable to load comments.')
  if (response.status === 204) return []
  const data = await readQueryResponse(response)
  if (data == null) return []
  if (!Array.isArray(data)) throw new Error('Unable to read comments.')
  return (data as CommentRecord[])
    .filter((item) => Number(item?.query_id) === queryId && Number(item.comment_id) > 0
      && (commentId == null || Number(item.comment_id) === commentId))
    .sort((a, b) => a.comment_id - b.comment_id)
    .map((item) => ({
      id: String(item.comment_id),
      sender: Number(item.commented_by) === userId ? 'Student' : 'Administrator',
      senderName: item.commented_by_name?.trim(),
      body: item.comments_text ?? '',
      sentAt: commentTime(item.commented_at),
      channel: 'Portal',
      attachments: mapAttachments(item.comment_attachments, queryId, Number(item.comment_id)),
    }))
}

export async function reopenConvocationQuery(
  token: string, userId: number, record: ConvocationQueryRecord,
): Promise<StudentQuery> {
  const status = queryStatus(record)
  if (status !== 'Responded' && status !== 'Resolved') throw new Error('This query is already open.')
  const response = await fetch(`${API_BASE_URL}/api/updateconvocationquery/${record.query_id}`, {
    method: 'PUT',
    headers: { accept: 'application/json', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query_id: record.query_id,
      convocation_id: record.convocation_id,
      student_id: record.student_id,
      category_id: record.category_id,
      subject: record.subject,
      description: record.description,
      status_id: PENDING_STATUS_ID,
      is_admin_created: record.is_admin_created ?? false,
      created_by: record.created_by ?? userId,
      updated_by: userId,
      attachments: record.query_attachments ?? record.attachments ?? [],
    }),
    signal: AbortSignal.timeout(30000),
  })
  const result = response.ok ? Number(await response.text()) : 0
  if (!Number.isSafeInteger(result) || result <= 0) throw new Error('Unable to reopen this query.')
  return { ...mapQuery(record), status: 'Pending' }
}
