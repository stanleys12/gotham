import { Kafka } from 'kafkajs';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

const kafka = new Kafka({
  clientId: 'live-ingestor',
  brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
});

const producer = kafka.producer();

const OPENSKY_API_URL = 'https://opensky-network.org/api/states/all';

async function fetchLiveFlights() {
  try {
    // We fetch all flights but will only process a subset to avoid flooding
    const response = await axios.get(OPENSKY_API_URL, { timeout: 10000 });
    
    if (!response.data || !response.data.states) {
      console.warn('Invalid response from OpenSky');
      return [];
    }

    const states = response.data.states;
    // OpenSky state vector format:
    // [0] icao24, [1] callsign, [2] origin_country, [3] time_position, 
    // [4] last_contact, [5] longitude, [6] latitude, [7] baro_altitude, 
    // [8] on_ground, [9] velocity, [10] true_track, [11] vertical_rate,
    // [12] sensors, [13] geo_altitude, [14] squawk, [15] spi, [16] position_source
    
    const events = [];
    
    const airports = ['JFK', 'LHR', 'HND', 'CDG', 'FRA', 'DXB', 'LAX', 'SIN', 'AMS', 'ICN', 'YYZ', 'SYD'];
    
    // Process first 150 flights that are airborne and have valid coordinates
    let count = 0;
    for (const state of states) {
      if (count >= 150) break;
      
      const [
        icao24, callsign, origin_country, time_position, last_contact,
        lng, lat, baro_altitude, on_ground, velocity, true_track, vertical_rate
      ] = state;

      if (!on_ground && lat !== null && lng !== null) {
        const cleanCallsign = (callsign || '').trim();
        const entityId = cleanCallsign.length > 0 ? cleanCallsign : `UNK-${icao24}`;
        
        // Deterministic mock route based on icao24
        const hash1 = icao24.charCodeAt(0) % airports.length;
        const hash2 = (icao24.charCodeAt(icao24.length - 1) + 1) % airports.length;
        const origin = airports[hash1];
        const destination = airports[hash2 !== hash1 ? hash2 : (hash2 + 1) % airports.length];
        
        const speedKmph = velocity ? Math.round(Number(velocity) * 3.6) : 0;
        const altMeters = baro_altitude ? Math.round(Number(baro_altitude)) : 0;
        const heading = true_track ? Math.round(Number(true_track)) : 0;
        const vRate = vertical_rate ? Number(vertical_rate) : 0;
        const status = vRate > 0.5 ? 'CLIMBING' : vRate < -0.5 ? 'DESCENDING' : 'CRUISING';

        events.push({
          id: uuidv4(),
          type: 'movement',
          timestamp: new Date().toISOString(),
          entityId: entityId,
          entityType: 'aircraft',
          location: {
            lat: Number(lat),
            lng: Number(lng),
            alt: altMeters
          },
          metadata: {
            source: 'opensky-live',
            speed: speedKmph,
            description: `Live flight from ${origin_country}`,
            originCountry: origin_country,
            icao24: icao24,
            heading,
            status,
            route: `${origin} ➔ ${destination}`,
          }
        });
        count++;
      }
    }
    
    return events;
  } catch (err) {
    console.error('Error fetching live flights from OpenSky', err);
    return [];
  }
}

async function run() {
  await producer.connect();
  console.log('Live Ingestor connected to Kafka');

  // Fetch every 15 seconds to respect OpenSky rate limits
  setInterval(async () => {
    const events = await fetchLiveFlights();
    
    if (events.length > 0) {
      try {
        const messages = events.map((event: any) => ({
          key: event.entityId,
          value: JSON.stringify(event)
        }));

        await producer.send({
          topic: 'entity.events',
          messages,
        });
        console.log(`Produced ${events.length} live flight events.`);
      } catch (err) {
        console.error('Error producing events to Kafka', err);
      }
    }
  }, 15000);
}

run().catch(console.error);
