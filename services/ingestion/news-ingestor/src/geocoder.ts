const LOCATION_DICTIONARY: Record<string, { lat: number, lng: number }> = {
  // Countries
  "us": { lat: 37.0902, lng: -95.7129 },
  "u.s.": { lat: 37.0902, lng: -95.7129 },
  "united states": { lat: 37.0902, lng: -95.7129 },
  "china": { lat: 35.8617, lng: 104.1954 },
  "iran": { lat: 32.4279, lng: 53.6880 },
  "russia": { lat: 61.5240, lng: 105.3188 },
  "ukraine": { lat: 48.3794, lng: 31.1656 },
  "israel": { lat: 31.0461, lng: 34.8516 },
  "gaza": { lat: 31.4167, lng: 34.3333 },
  "palestine": { lat: 31.9522, lng: 35.2332 },
  "uk": { lat: 55.3781, lng: -3.4360 },
  "united kingdom": { lat: 55.3781, lng: -3.4360 },
  "france": { lat: 46.2276, lng: 2.2137 },
  "germany": { lat: 51.1657, lng: 10.4515 },
  "india": { lat: 20.5937, lng: 78.9629 },
  "japan": { lat: 36.2048, lng: 138.2529 },
  "south korea": { lat: 35.9078, lng: 127.7669 },
  "north korea": { lat: 40.3399, lng: 127.5101 },
  "taiwan": { lat: 23.6978, lng: 120.9605 },
  "syria": { lat: 34.8021, lng: 38.9968 },
  "lebanon": { lat: 33.8547, lng: 35.8623 },
  "yemen": { lat: 15.5527, lng: 48.5164 },
  "saudi arabia": { lat: 23.8859, lng: 45.0792 },
  "turkey": { lat: 38.9637, lng: 35.2433 },
  "egypt": { lat: 26.8206, lng: 30.8025 },
  "brazil": { lat: -14.2350, lng: -51.9253 },
  "mexico": { lat: 23.6345, lng: -102.5528 },
  "canada": { lat: 56.1304, lng: -106.3468 },
  "australia": { lat: -25.2744, lng: 133.7751 },

  // Cities
  "washington": { lat: 38.9072, lng: -77.0369 },
  "new york": { lat: 40.7128, lng: -74.0060 },
  "london": { lat: 51.5074, lng: -0.1278 },
  "paris": { lat: 48.8566, lng: 2.3522 },
  "moscow": { lat: 55.7558, lng: 37.6173 },
  "beijing": { lat: 39.9042, lng: 116.4074 },
  "tehran": { lat: 35.6892, lng: 51.3890 },
  "jerusalem": { lat: 31.7683, lng: 35.2137 },
  "kiev": { lat: 50.4501, lng: 30.5234 },
  "kyiv": { lat: 50.4501, lng: 30.5234 },
  "tokyo": { lat: 35.6895, lng: 139.6917 },
  "seoul": { lat: 37.5665, lng: 126.9780 },
  "taipei": { lat: 25.0330, lng: 121.5654 },
  "berlin": { lat: 52.5200, lng: 13.4050 }
};

export function geocodeText(text: string): { lat: number, lng: number, matchedName: string } | null {
  if (!text) return null;
  
  const lowerText = text.toLowerCase();
  
  // Create an array of keys sorted by length descending so we match longer names first ("united states" before "united")
  const locations = Object.keys(LOCATION_DICTIONARY).sort((a, b) => b.length - a.length);

  for (const loc of locations) {
    // Basic word boundary match to avoid substring matches like 'us' inside 'trust'
    const regex = new RegExp(`\\b${loc.replace('.', '\\.')}\\b`, 'i');
    if (regex.test(lowerText)) {
      return { ...LOCATION_DICTIONARY[loc], matchedName: loc.toUpperCase() };
    }
  }

  return null;
}
