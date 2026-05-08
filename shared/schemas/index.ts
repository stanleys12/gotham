export type EventType = 'movement' | 'alert' | 'status' | 'relationship.extracted' | 'system.alerts';

export interface EntityEvent {
  id: string;
  type: EventType;
  timestamp: string;
  entityId: string;
  entityType: 'aircraft' | 'ship' | 'military' | 'infrastructure';
  location: {
    lat: number;
    lng: number;
    alt?: number; // Altitude in meters
  };
  metadata?: Record<string, any>;
}

export interface RelationshipEvent {
  id: string;
  type: 'relationship.extracted';
  timestamp: string;
  sourceEntityId: string;
  targetEntityId: string;
  relationshipType: 'APPROACHING' | 'OWNED_BY' | 'COMMUNICATING_WITH';
  confidence: number;
  metadata?: Record<string, any>;
}

export interface AlertEvent {
  id: string;
  type: 'system.alerts';
  timestamp: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  description: string;
  relatedEntities: string[];
  location?: { lat: number; lng: number };
}

