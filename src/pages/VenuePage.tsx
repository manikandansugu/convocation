import { VenueLocations } from '../components/VenueLocations'

export function VenuePage() {
  return (
    <div className="page venue-page">
      <section className="panel" aria-label="Lunch and parking locations">
        <VenueLocations />
      </section>
    </div>
  )
}
