import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { guestFileError, guestPhotoTypes } from '../services/guests'
import { Icon } from './ui/Icon'

interface GuestPhotoInputProps {
  guestNumber: number
  photo?: string
  photoFile?: File
  onChange: (preview: string, file?: File) => void
  onProcessing: (busy: boolean) => void
}

export function GuestPhotoInput({ guestNumber, photo, photoFile, onChange, onProcessing }: GuestPhotoInputProps) {
  const picker = useRef<HTMLInputElement>(null)
  const nativeCamera = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const selection = useRef(0)
  const [mode, setMode] = useState<'camera' | 'preview' | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const fileError = guestFileError('photo', photoFile)
  const hasFile = Boolean(photo || photoFile)

  useEffect(() => {
    if (!mode) return
    const modal = dialog.current!
    modal.showModal()
    const player = video.current
    let closed = false
    let stream: MediaStream | undefined
    if (mode === 'camera' && player) {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        .then((camera) => {
          if (closed) {
            camera.getTracks().forEach((track) => track.stop())
            return
          }
          stream = camera
          player.srcObject = camera
          return player.play()
        })
        .catch(() => {
          if (closed) return
          setError('Could not open the camera. Allow camera access or choose a photo from storage.')
          modal.close()
        })
    }
    return () => {
      closed = true
      stream?.getTracks().forEach((track) => track.stop())
      if (player) player.srcObject = null
      modal.close()
    }
  }, [mode])

  const openCamera = () => {
    selection.current += 1
    onProcessing(false)
    setError('')
    if (typeof navigator.mediaDevices?.getUserMedia === 'function') {
      setReady(false)
      setMode('camera')
    } else if (nativeCamera.current && 'capture' in nativeCamera.current) {
      nativeCamera.current.click()
    } else {
      setError('Camera access is unavailable here. Choose a photo from storage.')
    }
  }

  const capture = () => {
    const player = video.current
    if (!player?.videoWidth || !player.videoHeight) return
    const canvas = document.createElement('canvas')
    canvas.width = player.videoWidth
    canvas.height = player.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      setError('Unable to capture the photo. Try again or choose a photo from storage.')
      dialog.current?.close()
      return
    }
    setReady(false)
    context.drawImage(player, 0, 0)
    const current = ++selection.current
    canvas.toBlob((blob) => {
      if (!dialog.current?.open || current !== selection.current) return
      if (blob) {
        readPhoto(new File([blob], `guest-${guestNumber}.jpg`, { type: blob.type }))
      } else {
        setError('Unable to capture the photo. Try again or choose a photo from storage.')
      }
      dialog.current.close()
    }, 'image/jpeg', 0.92)
  }

  const choosePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) readPhoto(file)
  }

  const readPhoto = (file: File) => {
    // A slow file read must not overwrite a newer selection, capture or removal.
    const current = ++selection.current
    setError('')
    if (guestFileError('photo', file) || file.type === 'application/pdf') {
      // Keep the filename for replacement or removal without decoding the file as an image.
      onChange('', file)
      onProcessing(false)
      return
    }
    onProcessing(true)
    const reader = new FileReader()
    const readError = () => {
      if (current !== selection.current) return
      onProcessing(false)
      setError('Unable to open this image. Choose a different photo.')
    }
    reader.onerror = readError
    reader.onload = () => {
      if (current !== selection.current) return
      const image = new Image()
      image.onerror = readError
      image.onload = () => {
        if (current !== selection.current) return
        setError('')
        onChange(image.src, file)
        onProcessing(false)
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  }

  const removePhoto = () => {
    selection.current += 1
    onProcessing(false)
    onChange('')
    setError('')
  }

  return (
    <div className="aadhaar-upload guest-photo" role="group" aria-label={`Guest ${guestNumber} photo`}>
      <input hidden ref={picker} type="file" accept={guestPhotoTypes.join(',')} onChange={choosePhoto} />
      <input hidden ref={nativeCamera} type="file" accept="image/*" capture="environment" onChange={choosePhoto} />
      {photo ? (
        <button type="button" className="aadhaar-preview" aria-label="Enlarge guest photo" onClick={() => setMode('preview')}>
          <img src={photo} alt="Guest photo" />
          <Icon name="maximize" size={16} />
        </button>
      ) : (
        <span className="aadhaar-empty-preview"><Icon name={photoFile ? 'file' : 'user'} size={25} /><small>{photoFile?.name || 'Guest photo'}</small></span>
      )}
      <div className="guest-photo-actions">
        <button type="button" onClick={openCamera}><Icon name="camera" size={16} />{hasFile ? 'Retake' : 'Take photo'}</button>
        <button type="button" onClick={() => picker.current?.click()}><Icon name="file" size={15} />{hasFile ? 'Replace' : 'Choose file'}</button>
      </div>
      {hasFile && <button type="button" className="remove-aadhaar" onClick={removePhoto}>Remove photo</button>}
      {(error || fileError) && <p role="alert">{error || fileError}</p>}
      <dialog className="guest-photo-dialog" ref={dialog} aria-label="Guest photo" onClose={() => setMode(null)}>
        <header>
          <strong>Guest {guestNumber} photo</strong>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="x" /></button>
        </header>
        {mode === 'camera' && <>
          <video ref={video} playsInline muted onCanPlay={() => setReady(true)} />
          <button type="button" disabled={!ready} onClick={capture}>
            <Icon name="camera" size={18} /> {ready ? 'Capture photo' : 'Opening camera…'}
          </button>
        </>}
        {mode === 'preview' && <img src={photo} alt="Guest photo" />}
      </dialog>
    </div>
  )
}
