import type { IconName } from '../components/ui/Icon'

export type MapCategory = 'all' | 'auditorium' | 'parking' | 'gates' | 'food'
export const VENUE_ADDRESS = 'R2FW+WM3, Intra College Rd, Potheri, SRM Nagar, Kattankulathur, Tamil Nadu 603203'
export const PARKING_SOURCE = 'https://webstor.srmist.edu.in/web_assets/downloads/2023/convocation-2023-parent-venues-and-car%20parking.pdf#page=3'
export const ENTRY_SOURCE = 'https://afmdsrmist2024.in/wp-content/uploads/2024/02/Reach-AFMD.pdf#page=2'
export const VENUE_SOURCE = 'https://alumni.srmist.edu.in/events/event/540008.dz'
const mapsSearch = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`

export interface VenuePoint {
  id: string
  name: string
  category: Exclude<MapCategory, 'all'>
  icon: IconName
  description: string
  mapQuery: string
  mapsUrl: string
  sourceUrl: string
  sourceLabel: string
  note: string
  instructions: string[]
}

export const VENUE_POINTS: VenuePoint[] = [
  {
    id: 'auditorium', name: 'Dr. T. P. Ganesan Auditorium', category: 'auditorium', icon: 'award',
    description: VENUE_ADDRESS, mapQuery: `Dr. T. P. Ganesan Auditorium, ${VENUE_ADDRESS}`,
    mapsUrl: mapsSearch(`Dr. T. P. Ganesan Auditorium, ${VENUE_ADDRESS}`),
    sourceUrl: VENUE_SOURCE, sourceLabel: 'SRMIST venue address', note: 'Venue address confirmed by SRMIST',
    instructions: ['Approach the auditorium complex via Intra College Road.', 'Follow your pass and on-site signs for your assigned hall and building entrance.', 'Ask security about drop-off and accessible entry; keep the forecourt and emergency routes clear.'],
  },
  {
    id: 'gate-4', name: 'Gate No. 4 — Main Campus', category: 'gates', icon: 'location',
    description: 'The campus approach documented in the SRM AFMD 2024 auditorium travel guide, via Potheri Railway Station.',
    // Approximate entrance-circle pin, resolved from the Google listing's R2GR+9W7 plus code.
    // The travel guide identifies this main-campus approach as Gate 4; it is not a surveyed gate coordinate.
    mapQuery: '12.8259125,80.042296875',
    mapsUrl: mapsSearch('12.8259125,80.042296875'),
    sourceUrl: ENTRY_SOURCE, sourceLabel: 'Auditorium access guide · 2024', note: 'Approximate main-entrance pin · confirm Gate 4 on arrival',
    instructions: ['From Potheri station, use the overbridge to reach the main-campus side as described in the guide.', 'Check with security for the permitted vehicle entrance and auditorium approach.', 'Gate 4 is a campus gate, not an auditorium seating gate.'],
  },
  ...[
    { id: 'playground-parking', name: 'Playground — in front of the auditorium', location: 'In front of Dr. T. P. Ganesan Auditorium', pin: 'A2oZrTT8pBSL1cLfA', coordinates: '12.823839,80.0463321' },
    { id: 'mba-parking', name: 'MBA Car Parking', location: 'Behind the Faculty of Management', pin: 'r7Td2Hknv2gnSU896', coordinates: '12.8239892,80.0432757' },
    { id: 'pf-parking', name: 'PF Hostel Parking', location: 'Behind the Dental College', pin: '8bE6DWf9daG4CYhr9', coordinates: '12.8255905,80.0476413' },
    { id: 'vip-parking', name: 'VIP Parking — near Vendhar Square', location: 'Near Vendhar Square; restricted access', pin: '4qxrco9SU6B2vR7y6', coordinates: '12.8232204,80.0457832' },
  ].map((parking): VenuePoint => ({
    id: parking.id, name: parking.name, category: 'parking', icon: 'car',
    description: `${parking.location}. Listed in SRM’s 2023 convocation parking guide.`,
    mapQuery: parking.coordinates, mapsUrl: `https://goo.gl/maps/${parking.pin}`,
    sourceUrl: PARKING_SOURCE, sourceLabel: 'SRM convocation parking guide · 2023',
    note: parking.id === 'vip-parking' ? 'Restricted · permission required' : 'Historical parking location · confirm availability',
    instructions: [
      'Use the original Google Maps pin for the approach road.',
      parking.id === 'vip-parking' ? 'Use only with the appropriate event authorization.' : 'Park here only when directed by campus security or event marshals.',
      'Current capacity, walking time and shuttle availability have not been confirmed.',
    ],
  })),
  {
    id: 'java-green', name: 'Java Green Food Court', category: 'food', icon: 'coffee',
    description: 'Campus food court on Mahatma Gandhi Road, Potheri, SRM Nagar, Kattankulathur.',
    mapQuery: 'Java Green Food Court, Mahatma Gandhi Road, Potheri, SRM Nagar, Kattankulathur',
    mapsUrl: 'https://www.google.com/maps/?cid=11942677908734381200',
    sourceUrl: 'https://www.bharatibiz.com/en/java-green-food-court-098407-62269',
    sourceLabel: 'Java Green directory and linked Google Maps listing', note: 'Campus dining · purchases at your own cost',
    instructions: ['Open the Google Maps listing for directions and current stall information.', 'Check opening hours and campus visitor access before walking over.', 'This is a nearby dining option, not an assigned convocation meal-token venue.'],
  },
  {
    id: 'vendhar-square', name: 'Vendhar Square Food Court', category: 'food', icon: 'coffee',
    description: 'Food court in the auditorium area, at R2FW+83, Potheri, SRM Nagar, Kattankulathur.',
    mapQuery: '12.82387,80.04562', mapsUrl: mapsSearch('Vendhar Square Food Court, R2FW+83, Potheri, Kattankulathur'),
    sourceUrl: 'https://indiarestros.com/r/vendhar-square-guduvancheri-35cgjdq59n',
    sourceLabel: 'Vendhar Square food-court location listing', note: 'Near auditorium · purchases at your own cost',
    instructions: ['Select Open location for the food-court listing and walking directions.', 'Confirm current food-stall availability on arrival.', 'Students and accompanying guests should make their own food arrangements; no event meal entitlement is implied.'],
  },
]
