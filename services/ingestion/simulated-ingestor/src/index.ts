import { Kafka } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';

const kafka = new Kafka({
  clientId: 'simulated-ingestor',
  brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
});

const producer = kafka.producer();

// Random coordinates around major hubs
const HUBS = [
  { lat: 40.7128, lng: -74.0060, name: 'NYC' },
  { lat: 51.5074, lng: -0.1278, name: 'London' },
  { lat: 35.6895, lng: 139.6917, name: 'Tokyo' },
  { lat: 1.3521, lng: 103.8198, name: 'Singapore' }
];

const generateRandomEvent = () => {
  const hub = HUBS[Math.floor(Math.random() * HUBS.length)];
  const latOffset = (Math.random() - 0.5) * 10;
  const lngOffset = (Math.random() - 0.5) * 10;
  
  const entityTypes = ['aircraft', 'ship', 'military', 'infrastructure'];
  const entityType = entityTypes[Math.floor(Math.random() * entityTypes.length)];

  let description = '';
  switch(entityType) {
    case 'aircraft': description = 'In-flight routine patrol detected.'; break;
    case 'ship': description = 'Navigating international waters.'; break;
    case 'military': description = 'Conducting ground exercises in designated zone.'; break;
    case 'infrastructure': description = 'Operating at nominal capacity.'; break;
  }

  return {
    id: uuidv4(),
    type: 'movement',
    timestamp: new Date().toISOString(),
    entityId: `ENT-${Math.floor(Math.random() * 1000)}`,
    entityType,
    location: {
      lat: hub!.lat + latOffset,
      lng: hub!.lng + lngOffset,
      alt: entityType === 'aircraft' ? Math.floor(Math.random() * 10000) : 0
    },
    metadata: {
      source: 'simulated-ingestor',
      speed: Math.floor(Math.random() * 500),
      description
    }
  };
};

async function run() {
  await producer.connect();
  console.log('Simulated Ingestor connected to Kafka');

  setInterval(async () => {
    const event = generateRandomEvent();
    try {
      await producer.send({
        topic: 'entity.events',
        messages: [
          { key: event.entityId, value: JSON.stringify(event) }
        ],
      });
      console.log(`Produced event for ${event.entityId} at ${event.location.lat}, ${event.location.lng}`);
    } catch (err) {
      console.error('Error producing event', err);
    }
  }, 2000); // Generate event every 2 seconds
}

run().catch(console.error);
