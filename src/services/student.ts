export function saveGuestConsent(token: string, studentId: string): void {
  console.log('Saving guest consent for studentId:', studentId)
  void fetch('https://campustrustapi.srmnec.com/api/saveconvocationstudent', {
    method: 'POST',
    headers: {
      accept: 'text/plain',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ is_guest_consent: true, student_id: studentId }),
  }).catch(() => {
    // Acknowledgement does not wait for or display the API response.
  })
}
