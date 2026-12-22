import { API_BASE_URL } from './api'

type AttachmentEndpoint = 'photopreview' | 'download'

export async function getAttachmentPreview(
  token: string, fileName: string, signal: AbortSignal, endpoint: AttachmentEndpoint,
): Promise<Blob> {
  if (!token || !fileName) throw new Error('Attachment unavailable.')
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(30000)])
  const request = (path: AttachmentEndpoint) => {
    const url = new URL(`/api/${path}`, API_BASE_URL)
    url.searchParams.set('fileName', fileName)
    return fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: requestSignal })
  }
  let response = await request(endpoint)
  // The preview endpoint rejects extensionless GUIDs even for uploaded images.
  if (endpoint === 'photopreview' && [400, 404, 415].includes(response.status)) response = await request('download')
  if (!response.ok) throw new Error('Attachment unavailable.')
  const blob = await response.blob()
  // Downloads are served as application/octet-stream. Only preview supported file formats.
  const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer())
  const signature = String.fromCharCode(...header)
  const type = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff ? 'image/jpeg'
    : signature.startsWith('\x89PNG\r\n\x1a\n') ? 'image/png'
      : signature.startsWith('%PDF-') ? 'application/pdf'
        : signature.startsWith('RIFF') && signature.endsWith('WEBP') ? 'image/webp'
          : signature.endsWith('ftypavif') ? 'image/avif' : null
  if (!type) throw new Error('Unsupported attachment format.')
  return blob.slice(0, blob.size, type)
}
