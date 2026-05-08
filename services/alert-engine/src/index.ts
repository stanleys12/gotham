import { Kafka } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';

const kafka = new Kafka({
  clientId: 'alert-engine',
  brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
});

const consumer = kafka.consumer({ groupId: 'alert-engine-group' });
const producer = kafka.producer();

const recentPositions = new Map<string, { lat: number, lng: number, type: string, timestamp: number }>();

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  // Haversine formula
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

async function run() {
  await producer.connect();
  await consumer.connect();
  console.log('Alert Engine connected to Kafka');

  await consumer.subscribe({ topic: 'entity.events', fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      if (!message.value) return;
      const event = JSON.parse(message.value.toString());

      const now = Date.now();
      const entityId = event.entityId;
      const location = event.location;
      
      // Check for proximity alerts
      for (const [otherId, pos] of recentPositions.entries()) {
        if (otherId !== entityId && (now - pos.timestamp) < 60000) { // Only check recent positions within 1 min
          const distance = calculateDistance(location.lat, location.lng, pos.lat, pos.lng);
          
          if (distance < 50) { // Alert if within 50km
            // Prevent spamming the exact same alert
            if (Math.random() < 0.2) { 
              const alertEvent = {
                id: uuidv4(),
                type: 'system.alerts',
                timestamp: new Date().toISOString(),
                severity: distance < 10 ? 'CRITICAL' : 'HIGH',
                title: 'Proximity Alert',
                description: `${event.entityType} ${entityId} is within ${Math.round(distance)}km of ${pos.type} ${otherId}`,
                relatedEntities: [entityId, otherId],
                location: { lat: location.lat, lng: location.lng }
              };

              await producer.send({
                topic: 'system.alerts',
                messages: [{ value: JSON.stringify(alertEvent) }]
              });
              console.log(`[ALERT] Generated ${alertEvent.severity} alert for ${entityId} and ${otherId}`);
            }
          }
        }
      }

      recentPositions.set(entityId, { lat: location.lat, lng: location.lng, type: event.entityType, timestamp: now });
    },
  });
}

run().catch(console.error);
