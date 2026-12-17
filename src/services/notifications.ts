import { API_BASE_URL } from './api'
import type { ConvocationNotification } from '../types/notifications'

type NotificationRecord = Record<string, unknown>

export async function markNotificationsRead(token: string, studentId: number, notificationIds: string[]): Promise<void> {
  if (!token || !Number.isSafeInteger(studentId) || studentId <= 0) throw new Error('Please sign in again to update notifications.')
  const ids = [...new Set(notificationIds)].map(Number)
  if (!ids.length) return
  if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0)) throw new Error('Unable to identify the selected notifications.')
  const response = await fetch(`${API_BASE_URL}/api/convocationreadnotification/${studentId}`, {
    method: 'POST',
    headers: { accept: 'text/plain', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(ids.map((id) => ({ notification_id: id }))),
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error('Unable to mark notifications as read. Please try again.')
  // Read status is confirmed by reloading the notifications list after this call.
  // Do not require an integer body from an otherwise successful POST response.
}

export function mapNotifications(body: unknown): ConvocationNotification[] {
  if (typeof body === 'string') body = JSON.parse(body)
  const list = Array.isArray(body) ? body
    : body && typeof body === 'object'
      ? (body as NotificationRecord).notifications ?? (body as NotificationRecord).data
      : null
  if (!Array.isArray(list)) throw new Error('The notifications response format is not supported.')
  return list.map((item) => {
    if (!item || typeof item !== 'object') throw new Error('The notifications response format is not supported.')
    const record = item as NotificationRecord
    const value = (...keys: string[]) => keys.map((key) => record[key]).find((entry) => entry != null)
    const text = (...keys: string[]) => {
      const entry = value(...keys)
      return typeof entry === 'string' || typeof entry === 'number' ? String(entry) : ''
    }
    const id = text('notification_id', 'notificationId', 'id')
    const title = text('title', 'notification_title', 'notificationTitle', 'subject')
    const message = text('message', 'notification_message', 'notificationMessage', 'body', 'description')
    if (!id || (!title && !message)) throw new Error('The notifications response is missing its ID or content.')
    const category = text('category', 'notification_type', 'notificationType', 'type').toLowerCase()
    const timestamp = text('sent_at', 'sentAt', 'created_at', 'createdAt')
    const date = timestamp ? new Date(timestamp) : null
    const read = value('is_read', 'isRead', 'read')
    return {
      id,
      category: category === 'alert' ? 'Alert' : category === 'reminder' ? 'Reminder' : 'Announcement',
      title: title || 'Notification',
      message,
      audience: text('audience') || '',
      sentAt: date && !Number.isNaN(date.getTime()) ? date.toLocaleString('en-IN') : timestamp || '-',
      important: value('important', 'is_important', 'isImportant') === true,
      read: read === true || (typeof read === 'string' && read.trim().toUpperCase() === 'YES'),
    }
  })
}

export async function getNotifications(token: string, studentId: string | number, signal?: AbortSignal): Promise<ConvocationNotification[]> {
  const url = new URL(`${API_BASE_URL}/api/convocationstudentnotification`)
  url.searchParams.set('pageNo', '0')
  url.searchParams.set('recordCount', '0')
  url.searchParams.set('studentId', String(studentId))
  const response = await fetch(url.toString(), {
    headers: { accept: 'application/json', Authorization: `Bearer ${token}` },
    signal,
  })
  if (!response.ok) {
    throw new Error(response.status === 404
      ? 'The notifications endpoint is currently unavailable (404). Please try again later.'
      : 'Unable to load notifications. Please try again.')
  }
  if (response.status === 204) return []
  return mapNotifications(await response.json())
}
