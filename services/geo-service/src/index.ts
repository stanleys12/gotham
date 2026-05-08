import { Kafka } from 'kafkajs';
import { Pool } from 'pg';

const kafka = new Kafka({
  clientId: 'geo-service',
  brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
});

const consumer = kafka.consumer({ groupId: 'geo-service-group' });

const pool = new Pool({
  user: process.env.POSTGRES_USER || 'aegis_user',
  host: process.env.POSTGRES_HOST || 'localhost',
  database: process.env.POSTGRES_DB || 'aegis',
  password: process.env.POSTGRES_PASSWORD || 'aegis_password',
  port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
});

async function initDb() {
  const client = await pool.connect();
  try {
    await client.query(`CREATE EXTENSION IF NOT EXISTS postgis;`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS entity_locations (
        id SERIAL PRIMARY KEY,
        entity_id VARCHAR(255) NOT NULL,
        entity_type VARCHAR(255),
        location geometry(Point, 4326),
        altitude INTEGER,
        timestamp TIMESTAMP NOT NULL
      );
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS entity_locations_gix
      ON entity_locations USING GIST (location);
    `);
    console.log('PostGIS schema initialized');
  } finally {
    client.release();
  }
}

async function run() {
  await initDb();
  await consumer.connect();
  console.log('Geo Service connected to Kafka');

  await consumer.subscribe({ topic: 'entity.events', fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      if (!message.value) return;
      const event = JSON.parse(message.value.toString());

      const client = await pool.connect();
      try {
        await client.query(
          `INSERT INTO entity_locations (entity_id, entity_type, location, altitude, timestamp)
           VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326), $5, $6)`,
          [
            event.entityId,
            event.entityType,
            event.location.lng,
            event.location.lat,
            event.location.alt || 0,
            event.timestamp
          ]
        );
      } catch (err) {
        console.error('Error inserting geo data', err);
      } finally {
        client.release();
      }
    },
  });
}

run().catch(console.error);
