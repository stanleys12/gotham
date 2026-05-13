import { Kafka } from 'kafkajs';
import Parser from 'rss-parser';
import { v4 as uuidv4 } from 'uuid';
import { geocodeText } from './geocoder';

const kafka = new Kafka({
  clientId: 'news-ingestor',
  brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
});

const producer = kafka.producer();
const parser = new Parser();

// Top global news RSS feeds - using Google News for live up-to-date 2026 data
const RSS_FEEDS = [
  'https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en',
  'https://news.google.com/rss/search?q=US+Iran+dispute+when:7d&hl=en-US&gl=US&ceid=US:en',
  'https://news.google.com/rss/search?q=Trump+China+red+carpet+welcome+when:7d&hl=en-US&gl=US&ceid=US:en',
  'https://news.google.com/rss/search?q=Global+Geopolitics+when:1d&hl=en-US&gl=US&ceid=US:en'
];

// Keep track of processed GUIDs to avoid duplicates
const processedArticles = new Set<string>();

async function fetchNews() {
  const newEvents = [];

  for (const feedUrl of RSS_FEEDS) {
    try {
      const feed = await parser.parseURL(feedUrl);
      
      for (const item of feed.items) {
        if (!item.guid && !item.link) continue;
        const articleId = item.guid || item.link || '';
        
        const title = item.title || '';
        const snippet = item.contentSnippet || item.content || '';
        const sourceName = feed.title || 'Global News';

        // Geocode based on title first, then snippet
        const location = geocodeText(title) || geocodeText(snippet);

        if (location) {
          // Create deterministic entity ID based on article ID to allow frontend upserts
          let safeId = articleId.replace(/[^a-zA-Z0-9]/g, '');
          if (!safeId) safeId = title.replace(/[^a-zA-Z0-9]/g, '');
          const entityId = `NEWS-${safeId.substring(0, 16)}`;

          newEvents.push({
            id: uuidv4(),
            type: 'movement', // Using movement schema to plot on globe
            timestamp: new Date(item.isoDate || Date.now()).toISOString(),
            entityId: entityId,
            entityType: 'news',
            location: {
              lat: location.lat,
              lng: location.lng,
              alt: 0
            },
            metadata: {
              source: sourceName,
              description: snippet,
              title: title,
              link: item.link,
              matchedLocation: location.matchedName
            }
          });
        }
      }
    } catch (err) {
      console.error(`Error fetching feed ${feedUrl}:`, err);
    }
  }

  return newEvents;
}

async function run() {
  await producer.connect();
  console.log('News Ingestor connected to Kafka');

  // Wait 5 seconds to ensure API Gateway consumer is ready before first publish
  console.log('Waiting 5 seconds for consumers to initialize...');
  setTimeout(async () => {
    const initialEvents = await fetchNews();
    await publishEvents(initialEvents);

    // Poll every 30 seconds
    setInterval(async () => {
      const events = await fetchNews();
      await publishEvents(events);
    }, 30000);
  }, 5000);
}

async function publishEvents(events: any[]) {
  if (events.length === 0) return;

  try {
    const messages = events.map(event => ({
      key: event.entityId,
      value: JSON.stringify(event)
    }));

    await producer.send({
      topic: 'entity.events',
      messages,
    });
    console.log(`Produced ${events.length} new geographical news events.`);
  } catch (err) {
    console.error('Error producing news events to Kafka', err);
  }
}

run().catch(console.error);
