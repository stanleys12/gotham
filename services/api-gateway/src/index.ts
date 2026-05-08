import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { Kafka } from 'kafkajs';
import cors from 'cors';

const app = express();
app.use(cors());

const server = createServer(app);
const wss = new WebSocketServer({ server });

const kafka = new Kafka({
  clientId: 'api-gateway',
  brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
});

const consumer = kafka.consumer({ groupId: 'api-gateway-group' });

const connectedClients = new Set<WebSocket>();

wss.on('connection', (ws) => {
  console.log('Client connected');
  connectedClients.add(ws);

  ws.on('close', () => {
    console.log('Client disconnected');
    connectedClients.delete(ws);
  });
});

async function runKafkaConsumer() {
  await consumer.connect();
  console.log('Connected to Kafka');
  
  await consumer.subscribe({ topic: 'entity.events', fromBeginning: false });
  await consumer.subscribe({ topic: 'relationship.extracted', fromBeginning: false });
  await consumer.subscribe({ topic: 'system.alerts', fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      if (!message.value) return;
      const eventPayload = message.value.toString();
      
      // Broadcast to all connected WebSocket clients
      for (const client of connectedClients) {
        if (client.readyState === WebSocket.OPEN) {
          client.send(eventPayload);
        }
      }
    },
  });
}

runKafkaConsumer().catch(console.error);

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`API Gateway running on port ${PORT}`);
});
