import { Icon } from './ui/Icon'

const venues = [
  {
    type: 'Registration',
    name: 'Near Vendhar Square',
    mapsUrl: 'https://maps.app.goo.gl/Umvdh1CktX2Q7nfy7',
  },
  {
    type: 'Breakfast',
    name: 'Near Tech Park 1 Canteen',
    mapsUrl: 'https://maps.app.goo.gl/Sk1EdxPwvFZprqFZ6',
  },
  {
    type: 'Guests (Parents)',
    name: 'Tech Park 1',
    mapsUrl: 'https://maps.app.goo.gl/HAW8kETdadgMm81P7',
  },
  {
    type: 'Auditorium',
    name: 'T. P. Ganesan Auditorium',
    mapsUrl: 'https://maps.app.goo.gl/hfWPCoiCzS1sgJ328',
  },
  {
    type: 'Parking',
    name: 'Designated parking area',
    mapsUrl: 'https://maps.app.goo.gl/FoE7ajvkLiVoT1Ej9',
  },
]

export function VenueLocations() {
  return (
    <div className="instructions-venue-locations">
      {venues.map((venue) => (
        <div className="instructions-venue-box" key={venue.type}>
          <span className="venue-type">{venue.type}</span>
          <h4>{venue.name}</h4>
          <a href={venue.mapsUrl} target="_blank" rel="noopener noreferrer" className="map-link"
            aria-label={`Open ${venue.type} in Google Maps`}>
            <Icon name="map" size={14} /> Open in Google Maps
          </a>
        </div>
      ))}
    </div>
  )
}
