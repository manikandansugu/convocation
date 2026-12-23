import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { getAttachmentPreview } from '../services/attachments'
import { aadhaarDocumentIds, type SavedGuest } from '../services/guests'
import type { RootState } from '../store'
import { selectPassRequest } from '../store/auth'
import { Icon } from './ui/Icon'

interface SavedUploadProps {
  token: string
  label: string
  storedName?: string | null
  name?: string | null
  type?: string | number | null
}

function SavedUpload({ token, label, storedName, name, type }: SavedUploadProps) {
  const fileName = storedName?.trim().split(/[/\\]/).pop() || ''
  const isPdf = Number(type) === 58 || type === 'application/pdf' || /\.pdf$/i.test(name || '') || /\.pdf$/i.test(fileName)
  const [preview, setPreview] = useState<string>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!fileName || isPdf) return
    const controller = new AbortController()
    let url: string | undefined
    const endpoint = fileName.includes('.') ? 'photopreview' : 'download'
    getAttachmentPreview(token, fileName, controller.signal, endpoint).then((blob) => {
      if (controller.signal.aborted) return
      if (blob.type === 'application/pdf') return setPreview('pdf')
      url = URL.createObjectURL(blob)
      setPreview(url)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [token, fileName, isPdf])

  const message = !fileName ? 'Not uploaded' : failed ? 'Preview unavailable'
    : isPdf || preview === 'pdf' ? name || 'PDF uploaded' : 'Loading…'
  return (
    <div className="saved-guest-upload">
      {preview && preview !== 'pdf' && !failed
        ? <span className="aadhaar-preview"><img src={preview} alt={label} onError={() => setFailed(true)} /></span>
        : <span className="aadhaar-empty-preview"><Icon name="file" size={24}/><small>{message}</small></span>}
      <strong>{label}</strong>
    </div>
  )
}

function SavedGuestCard({ guest, token }: { guest: SavedGuest; token: string }) {
  const aadhaar = guest.aadhaar_no || guest.aadhar_no || ''
  return (
    <fieldset className="guest-person-card saved-guest" disabled>
      <div className="guest-fields two-fields">
        <label><span>Guest name</span><input readOnly value={guest.guest_name || '-'} /></label>
        <label><span>Relationship</span><input readOnly value={guest.relationship || '-'} /></label>
        <label><span>Mobile number</span><input readOnly value={guest.mobile_no || '-'} /></label>
        <label><span>Aadhaar number</span><input readOnly value={aadhaar.replace(/^(\d{4})(\d{4})(\d{4})$/, '$1 $2 $3') || '-'} /></label>
      </div>
      <div className="aadhaar-section">
        <div className="aadhaar-heading"><strong>Guest photo and Aadhaar</strong></div>
        <div className="aadhaar-upload-grid">
          <SavedUpload token={token} label="Guest photo" name={guest.photo_file_name} type={guest.photo_file_type}
            storedName={guest.photo_file_name_gui || guest.guest_photo_path} />
          {(['front', 'back'] as const).map((side) => {
            const doc = guest.guest_documents?.find((item) => Number(item.document_type_id) === aadhaarDocumentIds[side])
            return <SavedUpload key={side} token={token} label={`Aadhaar ${side}`} name={doc?.original_document_name}
              type={doc?.document_file_type} storedName={doc?.document_name_guid || doc?.document_path} />
          })}
        </div>
      </div>
    </fieldset>
  )
}

interface SavedGuestDetailsProps {
  guests: SavedGuest[]
  passIssued: boolean
  onBack: () => void
  onViewPass: () => void
}

export function SavedGuestDetails({ guests, passIssued, onBack, onViewPass }: SavedGuestDetailsProps) {
  const token = useSelector((state: RootState) => state.auth.loginResponse?.token ?? '')
  const { pending, error } = useSelector(selectPassRequest)
  const label = passIssued ? 'View Passes' : 'Generate Passes'
  return (
    <section className="panel guest-addition-card">
      <header>
        <div><p className="eyebrow">GUEST INFORMATION</p><h2>{guests.length === 1 ? 'Guest already registered' : 'Registered guests'}</h2></div>
        <span className="saved-guest-status"><Icon name="check" size={16}/> Read only</span>
      </header>
      <div className="guest-form-list">
        {guests.map((guest) => <SavedGuestCard key={guest.convoc_guest_id} guest={guest} token={token} />)}
      </div>
      {error && <p className="pass-request-error" role="alert">{error}</p>}
      <div className="screen-actions">
        <button type="button" className="secondary-button" onClick={onBack} disabled={pending}>Back</button>
        <button type="button" className="flow-primary" onClick={onViewPass} disabled={pending}>
          {pending ? (passIssued ? 'Loading passes…' : 'Generating passes…') : label} <Icon name="arrow" size={18}/>
        </button>
      </div>
    </section>
  )
}
