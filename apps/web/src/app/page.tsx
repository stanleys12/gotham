'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState, useRef } from 'react';
import './globals.css';

const Globe = dynamic(() => import('../components/Globe'), {
  ssr: false,
  loading: () => <div style={{ width: '100vw', height: '100vh', backgroundColor: '#0B0F19', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Initializing Aegis Global Visualization...</div>
});

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [events, setEvents] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [selectedEntity, setSelectedEntity] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('http://localhost:4001/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (res.ok) {
        const data = await res.json();
        setUserRole(data.role);
        setIsAuthenticated(true);
      } else {
        alert('Invalid credentials.');
      }
    } catch (err) {
      console.error(err);
      alert('Auth service unavailable. Ensure it is running on port 4001');
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;

    // Connect to API Gateway
    wsRef.current = new WebSocket('ws://localhost:4000');

    wsRef.current.onopen = () => {
      console.log('Connected to Aegis Intelligence Stream');
    };

    wsRef.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'system.alerts') {
          setAlerts(prev => [data, ...prev].slice(0, 50));
        } else if (data.type === 'relationship.extracted') {
          setRelationships(prev => [data, ...prev].slice(0, 50));
        } else {
          setEvents(prev => {
            const newEvents = [...prev];
            const existingIndex = newEvents.findIndex(e => e.entityId === data.entityId);
            if (existingIndex > -1) {
              newEvents[existingIndex] = data;
            } else {
              newEvents.push(data);
            }
            return newEvents;
          });
        }
      } catch (err) {
        console.error('Failed to parse event', err);
      }
    };

    return () => {
      wsRef.current?.close();
    };
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div style={{ width: '100vw', height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B0F19' }}>
        <form onSubmit={handleLogin} style={{ backgroundColor: '#111827', padding: '40px', borderRadius: '8px', border: '1px solid #1f2937', width: '300px' }}>
          <h1 style={{ margin: '0 0 20px 0', fontSize: '24px', color: 'white', textAlign: 'center', letterSpacing: '2px', textShadow: '0 0 10px rgba(0, 255, 255, 0.5)' }}>AEGIS OS</h1>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            style={{ width: '100%', padding: '10px', marginBottom: '15px', backgroundColor: '#1f2937', border: '1px solid #374151', color: 'white', borderRadius: '4px' }}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            style={{ width: '100%', padding: '10px', marginBottom: '20px', backgroundColor: '#1f2937', border: '1px solid #374151', color: 'white', borderRadius: '4px' }}
          />
          <button type="submit" style={{ width: '100%', padding: '10px', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
            AUTHENTICATE
          </button>
        </form>
      </div>
    );
  }

  const selectedEntityData = selectedEntity ? events.find(e => e.entityId === selectedEntity) : null;
  const relatedLinks = relationships.filter(r => r.sourceEntityId === selectedEntity || r.targetEntityId === selectedEntity);

  return (
    <main style={{ width: '100vw', height: '100vh', overflow: 'hidden', margin: 0, padding: 0, display: 'flex' }}>
      
      {/* Investigation Workspace (Left Panel) */}
      <div style={{ width: selectedEntity ? '300px' : '0px', transition: 'width 0.3s', backgroundColor: 'rgba(11, 15, 25, 0.9)', borderRight: selectedEntity ? '1px solid #1f2937' : 'none', display: 'flex', flexDirection: 'column', overflow: 'hidden', zIndex: 10 }}>
        {selectedEntityData && (
          <div style={{ padding: '20px', width: '300px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', color: '#60a5fa', textTransform: 'uppercase' }}>{selectedEntityData.entityId}</h2>
            <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '20px' }}>Type: {selectedEntityData.entityType}</div>
            
            {selectedEntityData.entityType === 'news' ? (
              <>
                <div style={{ marginBottom: '20px', marginTop: '10px' }}>
                  <div style={{ fontSize: '10px', color: '#6b7280', textTransform: 'uppercase' }}>News Source</div>
                  <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#fcd34d' }}>{selectedEntityData.metadata?.source || 'Global News'}</div>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <div style={{ fontSize: '10px', color: '#6b7280', textTransform: 'uppercase' }}>Headline</div>
                  <div style={{ fontSize: '16px', color: '#ffffff', lineHeight: 1.4, marginTop: '4px', fontWeight: 'bold' }}>
                    {selectedEntityData.metadata?.title || 'No headline'}
                  </div>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <div style={{ fontSize: '10px', color: '#6b7280', textTransform: 'uppercase' }}>Summary</div>
                  <div style={{ fontSize: '13px', color: '#d1d5db', lineHeight: 1.5, marginTop: '4px' }}>
                    {selectedEntityData.metadata?.description || 'No snippet available.'}
                  </div>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <div style={{ fontSize: '10px', color: '#6b7280', textTransform: 'uppercase' }}>Location Match</div>
                  <div style={{ fontSize: '14px', fontFamily: 'monospace', color: '#34d399', marginTop: '4px' }}>
                    {selectedEntityData.metadata?.matchedLocation || 'Unknown'}
                  </div>
                </div>

                {selectedEntityData.metadata?.link && (
                  <a href={selectedEntityData.metadata.link} target="_blank" rel="noreferrer" style={{ display: 'block', width: '100%', padding: '10px', backgroundColor: '#3b82f6', color: 'white', textAlign: 'center', borderRadius: '4px', textDecoration: 'none', fontSize: '12px', fontWeight: 'bold', marginBottom: '20px' }}>
                    READ FULL STORY
                  </a>
                )}
              </>
            ) : (
              <>
                <div style={{ marginBottom: '20px' }}>
                  <div style={{ fontSize: '10px', color: '#6b7280', textTransform: 'uppercase' }}>Current Location</div>
                  <div style={{ fontSize: '14px', fontFamily: 'monospace', color: '#e5e7eb' }}>
                    {selectedEntityData.location.lat.toFixed(4)}, {selectedEntityData.location.lng.toFixed(4)}
                  </div>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <div style={{ fontSize: '10px', color: '#6b7280', textTransform: 'uppercase' }}>Flight Details</div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
                    <span style={{ fontSize: '12px', color: '#9ca3af' }}>Est. Route:</span>
                    <span style={{ fontSize: '12px', color: '#60a5fa', fontWeight: 'bold' }}>{selectedEntityData.metadata?.route || 'Unknown'}</span>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                    <span style={{ fontSize: '12px', color: '#9ca3af' }}>Origin Country:</span>
                    <span style={{ fontSize: '12px', color: '#e5e7eb' }}>{selectedEntityData.metadata?.originCountry || 'Unknown'}</span>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                    <span style={{ fontSize: '12px', color: '#9ca3af' }}>Status:</span>
                    <span style={{ fontSize: '12px', color: selectedEntityData.metadata?.status === 'CLIMBING' ? '#34d399' : selectedEntityData.metadata?.status === 'DESCENDING' ? '#f87171' : '#e5e7eb' }}>
                      {selectedEntityData.metadata?.status || 'UNKNOWN'}
                    </span>
                  </div>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <div style={{ fontSize: '10px', color: '#6b7280', textTransform: 'uppercase', marginBottom: '8px' }}>Telemetry</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div style={{ backgroundColor: '#111827', padding: '8px', borderRadius: '4px' }}>
                      <div style={{ fontSize: '10px', color: '#6b7280' }}>ALTITUDE</div>
                      <div style={{ fontSize: '14px', fontFamily: 'monospace', color: '#e5e7eb' }}>{selectedEntityData.location.alt} m</div>
                    </div>
                    <div style={{ backgroundColor: '#111827', padding: '8px', borderRadius: '4px' }}>
                      <div style={{ fontSize: '10px', color: '#6b7280' }}>SPEED</div>
                      <div style={{ fontSize: '14px', fontFamily: 'monospace', color: '#e5e7eb' }}>{selectedEntityData.metadata?.speed || 0} km/h</div>
                    </div>
                    <div style={{ backgroundColor: '#111827', padding: '8px', borderRadius: '4px' }}>
                      <div style={{ fontSize: '10px', color: '#6b7280' }}>HEADING</div>
                      <div style={{ fontSize: '14px', fontFamily: 'monospace', color: '#e5e7eb' }}>{selectedEntityData.metadata?.heading || 0}°</div>
                    </div>
                    <div style={{ backgroundColor: '#111827', padding: '8px', borderRadius: '4px' }}>
                      <div style={{ fontSize: '10px', color: '#6b7280' }}>TRANSPONDER</div>
                      <div style={{ fontSize: '14px', fontFamily: 'monospace', color: '#e5e7eb' }}>{selectedEntityData.metadata?.icao24 || 'N/A'}</div>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '10px', color: '#6b7280', textTransform: 'uppercase' }}>Intelligence Links</div>
              {relatedLinks.length === 0 ? <div style={{ fontSize: '12px', color: '#4b5563' }}>No known links</div> : (
                relatedLinks.map(link => (
                  <div key={link.id} style={{ fontSize: '12px', marginTop: '5px', padding: '5px', backgroundColor: '#111827', borderRadius: '3px' }}>
                    {link.sourceEntityId === selectedEntity ? `[${link.relationshipType}] -> ${link.targetEntityId}` : `<- [${link.relationshipType}] ${link.sourceEntityId}`}
                  </div>
                ))
              )}
            </div>

            {userRole === 'ADMIN' && (
              <button style={{ width: '100%', padding: '8px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', marginTop: 'auto' }}>
                INITIATE INTERVENTION
              </button>
            )}
          </div>
        )}
      </div>

      <div style={{ flex: 1, position: 'relative' }}>
        <Globe events={events} onSelectEntity={setSelectedEntity} />
        <div style={{ position: 'absolute', top: 20, left: selectedEntity ? 20 : 20, zIndex: 10, color: 'white', pointerEvents: 'none' }}>
          <h1 style={{ margin: 0, fontSize: '24px', letterSpacing: '2px', textTransform: 'uppercase', textShadow: '0 0 10px rgba(0, 255, 255, 0.5)' }}>Aegis OS</h1>
          <p style={{ margin: 0, fontSize: '12px', color: '#88a0b9' }}>Global Operational Intelligence</p>
          <div style={{ marginTop: 20, padding: 10, backgroundColor: 'rgba(11, 15, 25, 0.8)', border: '1px solid #1f2937', borderRadius: 4, display: 'inline-block' }}>
            <div style={{ fontSize: '10px', color: '#4ade80', marginBottom: 5 }}>● SECURE UPLINK ({userRole})</div>
            <div style={{ fontSize: '12px' }}>Tracked Entities: {events.length}</div>
          </div>
        </div>
      </div>
      
      {/* Global Intelligence Feed (Right Panel) */}
      <div style={{ width: '350px', backgroundColor: '#0B0F19', borderLeft: '1px solid #1f2937', display: 'flex', flexDirection: 'column', height: '100vh', zIndex: 10 }}>
        
        {/* Alerts Panel */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', borderBottom: '1px solid #1f2937' }}>
          <div style={{ padding: '15px 20px', borderBottom: '1px solid #1f2937', backgroundColor: '#111827' }}>
            <h2 style={{ margin: 0, fontSize: '14px', color: '#f87171', textTransform: 'uppercase', letterSpacing: '1px' }}>Global Alerts</h2>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
            {alerts.length === 0 && <div style={{ color: '#6b7280', fontSize: '12px', textAlign: 'center', marginTop: '20px' }}>No active alerts</div>}
            {alerts.map(alert => (
              <div key={alert.id} style={{ padding: '10px', marginBottom: '8px', backgroundColor: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '4px', cursor: 'pointer' }} onClick={() => setSelectedEntity(alert.relatedEntities[0])}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <span style={{ fontSize: '10px', color: alert.severity === 'CRITICAL' ? '#f87171' : '#fbbf24', fontWeight: 'bold' }}>{alert.severity}</span>
                  <span style={{ fontSize: '10px', color: '#9ca3af' }}>{new Date(alert.timestamp).toLocaleTimeString()}</span>
                </div>
                <div style={{ fontSize: '13px', color: '#f3f4f6', fontWeight: 500 }}>{alert.title}</div>
                <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '4px' }}>{alert.description}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Knowledge Graph Panel */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '15px 20px', borderBottom: '1px solid #1f2937', backgroundColor: '#111827' }}>
            <h2 style={{ margin: 0, fontSize: '14px', color: '#60a5fa', textTransform: 'uppercase', letterSpacing: '1px' }}>Intelligence Graph</h2>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
            {relationships.length === 0 && <div style={{ color: '#6b7280', fontSize: '12px', textAlign: 'center', marginTop: '20px' }}>Awaiting AI correlations...</div>}
            {relationships.map(rel => (
              <div key={rel.id} style={{ padding: '10px', marginBottom: '8px', backgroundColor: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)', borderRadius: '4px', cursor: 'pointer' }} onClick={() => setSelectedEntity(rel.sourceEntityId)}>
                <div style={{ fontSize: '11px', color: '#9ca3af', display: 'flex', justifyContent: 'space-between' }}>
                  <span>AI Extracted Link</span>
                  <span>{Math.round(rel.confidence * 100)}% conf</span>
                </div>
                <div style={{ marginTop: '6px', fontSize: '12px', fontFamily: 'monospace', color: '#e5e7eb' }}>
                  <span style={{ color: '#34d399' }}>{rel.sourceEntityId}</span>
                  <br/>
                  <span style={{ color: '#60a5fa', fontSize: '10px' }}> └─[{rel.relationshipType}]─→ </span>
                  <span style={{ color: '#f472b6' }}>{rel.targetEntityId}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </main>
  );
}
