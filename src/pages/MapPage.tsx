import { useState } from 'react'
import { Icon } from '../components/ui/Icon'
import { CONVOCATION_YEAR } from '../config/ceremony'
import { VENUE_ADDRESS, VENUE_POINTS, type MapCategory } from '../config/map'

const categories: { id: MapCategory; label: string }[] = [
  { id: 'all', label: 'All locations' }, { id: 'auditorium', label: 'Auditorium' },
  { id: 'gates', label: 'Entrances' }, { id: 'parking', label: 'Parking' },
  { id: 'food', label: 'Nearby Food Courts' },
]

export function MapPage() {
  const [activeCategory, setActiveCategory] = useState<MapCategory>('all')
  const [selectedPointId, setSelectedPointId] = useState('auditorium')
  const selectedPoint = VENUE_POINTS.find((point) => point.id === selectedPointId) || VENUE_POINTS[0]
  const filteredPoints = VENUE_POINTS.filter((point) => activeCategory === 'all' || point.category === activeCategory)
  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(selectedPoint.mapQuery)}&z=17&output=embed`
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`Dr. T. P. Ganesan Auditorium, ${VENUE_ADDRESS}`)}`

  return (
    <div className="page campus-map-page real-campus-map-page">
      <section className="panel map-toolbar-panel">
        <div className="map-toolbar-header">
          <div><span className="eyebrow">SRMIST · KATTANKULATHUR</span><h2>Campus &amp; Venue Map</h2>
            <p><strong>Dr. T. P. Ganesan Auditorium</strong><br />{VENUE_ADDRESS}</p></div>
          <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="btn-google-maps"><Icon name="location" size={16} /> Directions to auditorium</a>
        </div>
        <div className="map-category-tabs" role="group" aria-label="Filter locations">
          {categories.map((category) => <button key={category.id} type="button" aria-pressed={activeCategory === category.id}
            className={activeCategory === category.id ? 'active' : ''} onClick={() => {
              setActiveCategory(category.id)
              const first = VENUE_POINTS.find((point) => category.id === 'all' || point.category === category.id)
              if (first) setSelectedPointId(first.id)
            }}>{category.label}</button>)}
        </div>
      </section>
      <div className="real-map-notice"><Icon name="location" size={20} /><p>Parking pins are from SRM’s 2023 convocation guide. The campus entrance is documented in a 2024 travel guide. These do not confirm {CONVOCATION_YEAR} event access. Follow campus security and event signs for parking, drop-off and building entrances.</p></div>
      <section className="real-map-layout" aria-label="Campus map and location directory">
        <div className="panel real-map-panel">
          <header><div><span className="eyebrow">GOOGLE MAPS</span><h3>{selectedPoint.name}</h3></div>
            <a href={selectedPoint.mapsUrl} target="_blank" rel="noopener noreferrer">Open location <Icon name="arrow" size={16} /></a></header>
          <iframe key={selectedPoint.id} title={`Google Maps: ${selectedPoint.name}`} src={embedUrl}
            loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          <p className="real-map-fallback">If the map does not load or a pin cannot be resolved, use <a href={selectedPoint.mapsUrl} target="_blank" rel="noopener noreferrer">Open location in Google Maps</a>. Use Google Maps for current routes and travel-time estimates.</p>
        </div>
        <aside className="panel real-map-directory" aria-label="Location directory"><h3>Locations &amp; access</h3>
          {filteredPoints.map((point) => <button type="button" key={point.id} className={selectedPoint.id === point.id ? 'active' : ''}
            aria-pressed={selectedPoint.id === point.id} onClick={() => setSelectedPointId(point.id)}><Icon name={point.icon} size={21} />
            <span><strong>{point.name.split(' — ')[0]}</strong><small>{point.note.split(' · ')[0]}</small></span></button>)}
        </aside>
      </section>
      <section className="panel real-map-details" aria-label="Selected location details">
        <div className="real-map-detail-heading"><Icon name={selectedPoint.icon} size={24} /><div><span className="eyebrow">{selectedPoint.category.toUpperCase()}</span><h3>{selectedPoint.name}</h3></div></div>
        <p>{selectedPoint.description}</p><span className="real-map-status">{selectedPoint.note}</span>
        <ul>{selectedPoint.instructions.map((instruction) => <li key={instruction}>{instruction}</li>)}</ul>
        <a href={selectedPoint.sourceUrl} target="_blank" rel="noopener noreferrer">Source: {selectedPoint.sourceLabel} <Icon name="arrow" size={14} /></a>
      </section>
    </div>
  )
}
