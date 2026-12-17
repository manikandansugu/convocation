import type { StudentQuery } from '../types/queries'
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
  if (query.attachment) {
    throw new Error('File upload is not connected yet. Remove the attachment to submit, or try again after upload is available.')
  }
  const response = await fetch(`${API_BASE_URL}/api/saveconvocationquery`, {
    method: 'POST',
    headers: {
      accept: 'text/plain', Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query_id: 0,
      convocation_id: 0,
      student_id: id,
      category_id: query.categoryId,
      subject: query.subject.trim(),
      description: query.description.trim(),
      status_id: 35,
      is_admin_created: true,
      created_by: createdBy,
      updated_by: 0,
      attachments: [],
    }),
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error('Unable to submit your query. Please try again.')
  const result = Number(await response.text())
  if (!Number.isSafeInteger(result) || result <= 0) {
    throw new Error('The query was not saved. Please try again.')
  }
  return result
}

interface ConvocationQueryRecord {
  query_id: number
  ticket_id: string | null
  query_category: string | null
  subject: string | null
  description: string | null
  query_status: string | null
  reply_count: number | null
  created_at?: string | null
  query_attachments?: { original_attachment_name?: string }[] | null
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
  let data: unknown = await response.json()
  // The endpoint may return its JSON list as a serialized string.
  if (typeof data === 'string') data = JSON.parse(data)
  if (!Array.isArray(data)) throw new Error('Unable to read support history. Please try again.')
  return (data as ConvocationQueryRecord[]).map((record) => {
    const id = String(record.query_id)
    const createdAt = record.created_at
      ? new Date(record.created_at).toLocaleString('en-IN') : '-'
    const status = record.query_status?.trim().toLowerCase()
    return {
      id,
      ticketId: record.ticket_id || id,
      category: record.query_category || '-',
      subject: record.subject || '-',
      email: '',
      attachmentName: record.query_attachments?.[0]?.original_attachment_name,
      status: status === 'resolved' || status === 'closed' ? 'Resolved'
        : status === 'responded' || status === 'replied' ? 'Responded' : 'Open',
      createdAt,
      replyCount: record.reply_count ?? 0,
      messages: record.description ? [{
        id: `${id}-description`, sender: 'Student', body: record.description,
        sentAt: createdAt, channel: 'Portal',
      }] : [],
    }
  })
}
