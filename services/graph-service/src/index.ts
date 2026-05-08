import { Kafka } from 'kafkajs';
import neo4j from 'neo4j-driver';

const kafka = new Kafka({
  clientId: 'graph-service',
  brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
});

const driver = neo4j.driver(
  process.env.NEO4J_URI || 'bolt://localhost:7687',
  neo4j.auth.basic(
    process.env.NEO4J_USER || 'neo4j',
    process.env.NEO4J_PASSWORD || 'aegis_password'
  )
);

const consumer = kafka.consumer({ groupId: 'graph-service-group' });

async function run() {
  await consumer.connect();
  console.log('Graph Service connected to Kafka');
  
  await consumer.subscribe({ topic: 'entity.events', fromBeginning: false });
  await consumer.subscribe({ topic: 'relationship.extracted', fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      if (!message.value) return;
      const event = JSON.parse(message.value.toString());

      const session = driver.session();
      try {
        if (topic === 'entity.events') {
          // Upsert entity node
          await session.run(
            `MERGE (e:Entity {id: $id})
             SET e.type = $type,
                 e.lastLat = $lat,
                 e.lastLng = $lng,
                 e.lastUpdated = $timestamp`,
            {
              id: event.entityId,
              type: event.entityType,
              lat: event.location?.lat,
              lng: event.location?.lng,
              timestamp: event.timestamp
            }
          );
        } else if (topic === 'relationship.extracted') {
          // Create relationship between nodes
          // Ensure both nodes exist first
          await session.run(
            `MERGE (s:Entity {id: $sourceId})
             MERGE (t:Entity {id: $targetId})
             MERGE (s)-[r:${event.relationshipType}]->(t)
             SET r.confidence = $confidence, r.lastUpdated = $timestamp`,
            {
              sourceId: event.sourceEntityId,
              targetId: event.targetEntityId,
              confidence: event.confidence,
              timestamp: event.timestamp
            }
          );
        }
      } catch (err) {
        console.error('Neo4j write error:', err);
      } finally {
        await session.close();
      }
    },
  });
}

run().catch(console.error);

process.on('SIGINT', async () => {
  await driver.close();
  process.exit(0);
});
