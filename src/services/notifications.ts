import { API_BASE_URL } from './api'
import type { ConvocationNotification } from '../types/notifications'

type NotificationRecord = Record<string, unknown>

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
    return {
      id,
      category: category === 'alert' ? 'Alert' : category === 'reminder' ? 'Reminder' : 'Announcement',
      title: title || 'Notification',
      message,
      audience: text('audience') || '',
      sentAt: date && !Number.isNaN(date.getTime()) ? date.toLocaleString('en-IN') : timestamp || '-',
      important: value('important', 'is_important', 'isImportant') === true,
      read: value('read', 'is_read', 'isRead') === true,
    }
  })
}

export async function getNotifications(token: string, studentId: string | number, signal?: AbortSignal): Promise<ConvocationNotification[]> {
  const response = await fetch(`${API_BASE_URL}/api/notifications/${encodeURIComponent(String(studentId))}`, {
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
