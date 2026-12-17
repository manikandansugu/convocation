import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { SeatingLayout, type SeatAllocation } from '../components/seating/SeatingLayout'
import { getBlockName, parseSeatId } from '../config/auditoriumSeats'
import { getStudentSeatingAllocation, type StudentSeatingAllocation } from '../services/seating'
import type { RootState } from '../store'
import { selectStudent } from '../store/auth'

export function SeatingLayoutPage() {
  const student = useSelector(selectStudent)
  const login = useSelector((state: RootState) => state.auth.loginResponse)
  const token = login?.token
  const studentId = login?.studentInfo.userDetails.userRefId ?? login?.studentInfo.profileDetails.studentId
  const owner = `${studentId ?? ''}:${token ?? ''}`
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<{
    owner: string; loaded: boolean; record: StudentSeatingAllocation | null; error: string
  }>({ owner: '', loaded: false, record: null, error: '' })

  useEffect(() => {
    if (!token || studentId == null) return
    const controller = new AbortController()
    getStudentSeatingAllocation(token, studentId, controller.signal).then((record) => {
      if (!controller.signal.aborted) setResult({ owner, loaded: true, record, error: '' })
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResult({
        owner, loaded: true, record: null,
        error: error instanceof Error ? error.message : 'Unable to load your seating allocation.',
      })
    })
    return () => controller.abort()
  }, [token, studentId, owner, retry])

  if (!token || studentId == null) return <div className="page seating-page"><p role="alert">Please sign in again to load your seating allocation.</p></div>
  if (result.owner !== owner || !result.loaded) return <div className="page seating-page"><p className="panel" role="status">Loading your seating allocation…</p></div>
  if (result.error) return <div className="page seating-page"><section className="panel"><p role="alert">{result.error}</p><button type="button" onClick={() => {
    setResult({ owner, loaded: false, record: null, error: '' })
    setRetry((value) => value + 1)
  }}>Retry</button></section></div>
  if (!result.record) return <div className="page seating-page"><p className="panel">Your seat has not been allocated yet.</p></div>
  const seat = parseSeatId(result.record.seat_no || '')
  const block = seat && getBlockName(seat.row, seat.number)
  if (!seat || !block) return <div className="page seating-page"><p className="panel">Your allocated seat is {result.record.seat_no}. This seat is not available in the current auditorium map.</p></div>
  const seatingAllocations: SeatAllocation[] = [
    {
      id: 'student-current',
      name: student.name,
      registerNumber: String(studentId),
      block,
      row: seat.row,
      seat: seat.number,
      type: 'student',
      photoUrl: student.photoUrl,
      department: student.department,
      role: student.degree ? `${student.degree} Graduate` : 'Graduate',
      email: student.email,
    },
  ]
  const staff = result.record.staff_seat
  const staffSeat = staff?.seat_no ? parseSeatId(staff.seat_no) : null
  const staffBlock = staffSeat && getBlockName(staffSeat.row, staffSeat.number)
  if (staff && staffSeat && staffBlock) {
    seatingAllocations.push({
      id: `staff-${staff.emp_id}`,
      name: staff.staff_name?.trim() || 'Assigned Staff',
      registerNumber: String(staff.emp_id),
      block: staffBlock,
      row: staffSeat.row,
      seat: staffSeat.number,
      type: 'staff',
      role: 'Assigned Staff',
    })
  }

  return (
    <div className="page seating-page">
      {staff && !staffBlock && <section className="panel"><h2>{staff.staff_name?.trim() || 'Assigned Staff'}</h2><p>Employee ID: {staff.emp_id} · Row: {staff.row_name || '-'} · Seat: {staff.seat_no || '-'}</p></section>}
      <SeatingLayout allocations={seatingAllocations} selectedId="student-current" showRoster />
    </div>
  )
}
