import { Icon } from './ui/Icon'

const venues = [
  {
    type: 'Lunch Venue',
    name: 'Sannasi Hostel',
    mapsUrl: 'https://maps.app.goo.gl/GAxoaVyLgXdR3VEc8',
    linkText: 'View Location on Google Maps',
  },
  {
    type: 'Car Parking',
    name: 'Playground (In front of Dr. T. P. Ganesan Auditorium)',
    mapsUrl: 'https://goo.gl/maps/A2oZrTT8pBSL1cLfA',
    linkText: 'View Parking Location on Google Maps',
  },
]

export function VenueLocations() {
  return (
    <div className="instructions-venue-locations">
      {venues.map((venue) => (
        <div className="instructions-venue-box" key={venue.type}>
          <span className="venue-type">{venue.type}</span>
          <h4>{venue.name}</h4>
          <a href={venue.mapsUrl} target="_blank" rel="noopener noreferrer" className="map-link">
            <Icon name="map" size={14} /> {venue.linkText}
          </a>
        </div>
      ))}
    </div>
  )
}
