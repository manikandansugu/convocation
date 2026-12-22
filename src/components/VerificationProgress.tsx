import { Icon } from './ui/Icon'

export function VerificationProgress({ totalSteps }: { totalSteps: 4 | 5 }) {
  return (
    <div
      className="five-step-progress"
      role="progressbar"
      aria-label="Registration progress"
      aria-valuemin={1}
      aria-valuenow={2}
      aria-valuemax={totalSteps}
      aria-valuetext={`Step 2 of ${totalSteps}, Face verification`}
    >
      <span className="done"><Icon name="check" size={16} /></span>
      <i className="done" />
      <span className="active">2</span>
      <i />
      <span>3</span>
      <i />
      <span>4</span>
      {totalSteps === 5 && <><i /><span>5</span></>}
    </div>
  )
}
