import { useEffect, useRef, useState } from 'react'
import { GuestPhotoInput } from '../components/GuestPhotoInput'
import { Icon } from '../components/ui/Icon'
import { aadhaarTypes, guestFileError, guestRelationships, validateGuestFiles } from '../services/guests'
import type { Guest, GuestFiles } from '../types/registration'

const DEFAULT_MAX_GUESTS = 1

interface AadhaarUploadProps {
  index: number
  side: 'front' | 'back'
  file?: File
  onChange: (file?: File) => void
}

function AadhaarUpload({ index, side, file, onChange }: AadhaarUploadProps) {
  const id = `aadhaar-${side}-${index}`
  const preview = useRef<HTMLImageElement>(null)
  const error = guestFileError(side, file)

  useEffect(() => {
    if (!file || !preview.current) return
    const url = URL.createObjectURL(file)
    preview.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  return (
    <div className="aadhaar-upload">
      <input id={id} type="file" accept={aadhaarTypes.join(',')} onChange={(event) => {
        const selected = event.target.files?.[0]
        event.target.value = ''
        if (selected) onChange(selected)
      }} />
      <label className="aadhaar-upload-trigger" htmlFor={id}>
        {file && !error && file.type !== 'application/pdf' ? (
          <span className="aadhaar-preview"><img ref={preview} alt={`Aadhaar card ${side} preview`} /></span>
        ) : (
          <span className="aadhaar-empty-preview"><Icon name="file" size={25}/><small>{file ? file.name : `No ${side} image uploaded`}</small></span>
        )}
        <strong><Icon name="file" size={15}/> {file ? 'Replace' : 'Upload'} Aadhaar {side}</strong>
        <small>{file && !error ? 'Ready to upload' : 'PNG, JPG, WEBP, AVIF or PDF'}</small>
      </label>
      {file && <button type="button" className="remove-aadhaar" onClick={() => onChange()}>Remove</button>}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

const buildGuestSlots = (initialGuests: Guest[], count: number): Guest[] =>
  Array.from({ length: count }, (_, index) => initialGuests[index] || { name: '', relationship: '', aadhaarNumber: '' })

interface GuestAdditionPageProps {
  initialGuests: Guest[]
  maxGuests?: number
  paidAmount?: number
  onBack: () => void
  onContinue: (guests: Guest[]) => void
  onSaveGuest: (guest: Guest, index: number, files: GuestFiles) => Promise<number>
  studentRegisterNumber?: string
}

export function GuestAdditionPage({ initialGuests, maxGuests = DEFAULT_MAX_GUESTS, paidAmount, onBack, onContinue, onSaveGuest, studentRegisterNumber = 'current-student' }: GuestAdditionPageProps) {
  const disclaimerStorageKey = `convocation-guest-disclaimer-${studentRegisterNumber}`
  const [addingGuests, setAddingGuests] = useState(false)
  const [guests, setGuests] = useState<Guest[]>(() => buildGuestSlots(initialGuests || [], maxGuests))
  const [guestFiles, setGuestFiles] = useState<Record<number, GuestFiles>>({})
  const [readingPhotos, setReadingPhotos] = useState<Record<number, boolean>>({})
  const processingPhoto = Object.values(readingPhotos).some(Boolean)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(() => window.localStorage.getItem(disclaimerStorageKey) === 'true')
  const guestFormDisabled = !addingGuests || saving
  const submitDisabled = saving || (addingGuests && (
    processingPhoto || !disclaimerAccepted || Object.values(guestFiles).some(validateGuestFiles)
  ))

  const submitGuests = async () => {
    if (submitDisabled) return
    if (!addingGuests) {
      // Keep any guests already saved before a partial submission failed.
      onContinue(guests.filter((guest) => guest.convocGuestId))
      return
    }

    const missingPhoto = guests.findIndex((guest, index) => !guest.convocGuestId && !guestFiles[index]?.photo)
    if (missingPhoto >= 0) {
      setSaveError(`Please take or choose a photo for Guest ${missingPhoto + 1}.`)
      return
    }
    setSaving(true)
    setSaveError('')
    const saved = [...guests]
    try {
      for (let index = 0; index < saved.length; index += 1) {
        if (saved[index].convocGuestId) continue
        const id = await onSaveGuest(saved[index], index, guestFiles[index] ?? {})
        saved[index] = { ...saved[index], convocGuestId: id }
        setGuests([...saved])
      }
      onContinue(saved)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to save guest details. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const updateDisclaimerAcceptance = (accepted: boolean) => {
    if (disclaimerAccepted) return
    setDisclaimerAccepted(accepted)
    window.localStorage.setItem(disclaimerStorageKey, String(accepted))
    if (accepted) {
      window.localStorage.setItem(`${disclaimerStorageKey}-accepted-at`, new Date().toISOString())
    } else {
      window.localStorage.removeItem(`${disclaimerStorageKey}-accepted-at`)
    }
  }

  const updateGuest = (index: number, field: keyof Guest, value: string) => {
    setGuests((current) =>
      current.map((guest, guestIndex) =>
        guestIndex === index ? { ...guest, [field]: value } : guest,
      ),
    )
  }

  const updateFile = (index: number, field: keyof GuestFiles, file?: File) => {
    setSaveError('')
    setGuestFiles((current) => ({ ...current, [index]: { ...current[index], [field]: file } }))
  }

  return (
    <div className="page prototype-page guest-addition-page">
      <div className="five-step-progress"><span className="done"><Icon name="check" size={13}/></span><i className="done"/><span className="done"><Icon name="check" size={13}/></span><i className="done"/><span className="done"><Icon name="check" size={13}/></span><i className="done"/><span className="active">4</span><i/><span>5</span></div>

      <div className="guest-payment-note">
        <Icon name={paidAmount != null ? 'check' : 'ticket'} size={17}/>
        <div>
          {paidAmount != null && <strong>Payment completed — ₹{paidAmount.toLocaleString('en-IN')}</strong>}
          <span>{maxGuests === 1 ? 'One guest pass is' : `${maxGuests} guest passes are`} included in your registration. No additional payment is required.</span>
        </div>
      </div>

      <form className="panel guest-addition-card" onSubmit={(event) => { event.preventDefault(); void submitGuests() }}>
        <header style={{display:"flex", flexDirection:"column",justifyContent:"start",alignItems:"start"}}>
          <div><p className="eyebrow">GUEST INFORMATION</p><h2>Who is joining you?</h2></div>
          <label className="guest-opt-in">
            <input
              type="checkbox"
              checked={addingGuests}
              disabled={saving}
              onChange={(event) => setAddingGuests(event.target.checked)}
            />
            {maxGuests === 1 ? 'Add Guest Details' : 'I want to add guests'}
          </label>
        </header>
        {guests.length === 0 ? <div className="empty-guest-state"><Icon name="user" size={32}/><strong>No guests added</strong><span>You can continue and generate only your student pass.</span></div> :
          <div className="guest-form-list">
            {guests.map((guest, index) => <section className="guest-person-card" key={index}>
              <fieldset className="guest-person-content" disabled={guestFormDisabled || Boolean(guest.convocGuestId)} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
                <div className="guest-fields two-fields">
                  <label><span>Guest name <b>*</b></span><input value={guest.name} onChange={(event) => updateGuest(index, 'name', event.target.value)} placeholder="Enter full name" required/></label>
                  <label><span>Relationship <b>*</b></span><select value={guest.relationship} onChange={(event) => updateGuest(index, 'relationship', event.target.value)} required><option value="">Select relationship</option>{guestRelationships.map(({ id, label }) => <option key={id} value={label}>{label}</option>)}</select></label>
                  <label><span>Mobile number <b>*</b></span><input type="tel" inputMode="numeric" value={guest.mobile || ''} onChange={(event) => updateGuest(index, 'mobile', event.target.value.replace(/\D/g, '').slice(0, 10))} pattern="[0-9]{10}" maxLength={10} placeholder="Enter 10-digit mobile number" required /></label>
                </div>
                <div className="aadhaar-section">
                  <div className="aadhaar-heading"><div><strong>Guest photo and Aadhaar</strong><span>A guest photo is required. Take a photo or choose a JPEG, PNG or PDF. Each file must be 2 MB or smaller.</span></div></div>
                  <div className="aadhaar-upload-grid">
                    <GuestPhotoInput
                      guestNumber={index + 1}
                      photo={guest.photoPreview}
                      photoFile={guestFiles[index]?.photo}
                      onChange={(preview, file) => {
                        updateGuest(index, 'photoPreview', preview)
                        updateFile(index, 'photo', file)
                      }}
                      onProcessing={(busy) => setReadingPhotos((current) => ({ ...current, [index]: busy }))}
                    />
                    {(['front', 'back'] as const).map((side) => (
                      <AadhaarUpload key={side} index={index} side={side} file={guestFiles[index]?.[side]} onChange={(file) => updateFile(index, side, file)} />
                    ))}
                  </div>
                  <label className="aadhaar-number-field"><span>Aadhaar number <b>*</b></span><div><input value={guest.aadhaarNumber.replace(/\D/g, '').slice(0, 12).match(/.{1,4}/g)?.join(' ') || ''} onChange={(event) => updateGuest(index, 'aadhaarNumber', event.target.value.replace(/\D/g, '').slice(0, 12))} placeholder="5635 5362 8373" inputMode="numeric" pattern="[0-9]{4} [0-9]{4} [0-9]{4}" maxLength={14} required/></div></label>
                  <p className="aadhaar-privacy">Selected photos and Aadhaar files will be uploaded when you select Generate Passes.</p>
                </div>
              </fieldset>
            </section>)}
          </div>
        }
        <section className={`guest-disclaimer ${disclaimerAccepted ? 'accepted' : ''}`}>
          <div className="guest-disclaimer-heading">
            <span><Icon name="shield" size={18}/></span>
            <div>
              <strong>Guest Accommodation and Refreshments Disclaimer</strong>
              <p>The university will not provide accommodation, food, or refreshments for accompanying guests.</p>
            </div>
          </div>
          <label>
            <input
              type="checkbox"
              checked={disclaimerAccepted}
              disabled={guestFormDisabled || disclaimerAccepted}
              onChange={(event) => updateDisclaimerAcceptance(event.target.checked)}
              required
            />
            <span>I acknowledge that I must arrange and bear the cost of accommodation, food, and refreshments for my accompanying guest.</span>
          </label>
          <small>This acknowledgement is mandatory before a guest pass can be generated.</small>
        </section>
        {addingGuests && saveError && <p role="alert">{saveError}</p>}
        <div className="screen-actions"><button type="button" className="secondary-button" disabled={saving} onClick={onBack}>Back</button><button className="flow-primary" type="submit" disabled={submitDisabled}>{saving ? 'Saving guests…' : 'Generate Passes'} <Icon name="arrow" size={18}/></button></div>
      </form>
    </div>
  )
}
