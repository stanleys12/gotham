import { Kafka } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';

const kafka = new Kafka({
  clientId: 'ai-agent',
  brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
});

const consumer = kafka.consumer({ groupId: 'ai-agent-group' });
const producer = kafka.producer();

const recentEntities: any[] = [];

async function run() {
  await producer.connect();
  await consumer.connect();
  console.log('AI Agent connected to Kafka');

  await consumer.subscribe({ topic: 'entity.events', fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      if (!message.value) return;
      const event = JSON.parse(message.value.toString());

      recentEntities.push(event);
      if (recentEntities.length > 50) recentEntities.shift();

      // Mock LLM intelligence: randomly extract a relationship between the new event and an older one
      // In a real system, an LLM would analyze this based on OSINT or vector DB context.
      if (Math.random() < 0.1 && recentEntities.length > 1) {
        const randomTarget = recentEntities[Math.floor(Math.random() * (recentEntities.length - 1))];
        
        if (randomTarget.entityId !== event.entityId) {
          const relationshipTypes = ['APPROACHING', 'OWNED_BY', 'COMMUNICATING_WITH'];
          const relationshipType = relationshipTypes[Math.floor(Math.random() * relationshipTypes.length)];
          
          const relationshipEvent = {
            id: uuidv4(),
            type: 'relationship.extracted',
            timestamp: new Date().toISOString(),
            sourceEntityId: event.entityId,
            targetEntityId: randomTarget.entityId,
            relationshipType,
            confidence: parseFloat((Math.random() * 0.5 + 0.5).toFixed(2)),
            metadata: {
              source: 'ai-agent-mock'
            }
          };

          await producer.send({
            topic: 'relationship.extracted',
            messages: [{ value: JSON.stringify(relationshipEvent) }]
          });
          console.log(`[AI] Extracted: ${relationshipEvent.sourceEntityId} -[${relationshipType}]-> ${relationshipEvent.targetEntityId}`);
        }
      }
    },
  });
}

run().catch(console.error);
