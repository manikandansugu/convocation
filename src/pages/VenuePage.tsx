import { VenueLocations } from '../components/VenueLocations'

export function VenuePage() {
  return (
    <div className="page venue-page">
      <section className="panel" aria-label="Convocation locations">
        <VenueLocations />
      </section>
    </div>
  )
}
