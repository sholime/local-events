// Reads a map point typed or pasted as "45.2671, 19.8335" (the format Google Maps copies).
export type Coordinates = { latitude: number; longitude: number };

export function parseCoordinates(text: string): Coordinates | null | 'invalid' {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return 'invalid';
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return 'invalid';
  return { latitude, longitude };
}
