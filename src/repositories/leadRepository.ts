import type { CreateLeadPayload, CreateLeadResponse } from '../types';

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || 'https://super-backend-eosin.vercel.app'
).replace(/\/+$/, '');
// const API_BASE = (
//   import.meta.env.VITE_API_BASE_LOCAL_URL || 'http://localhost:5000'
// ).replace(/\/+$/, '');

const CREATE_LEAD_URL = `${API_BASE}/api/leads`;

// const OPENCAGE_API_KEY =
//   import.meta.env.VITE_OPENCAGE_API_KEY || '1aa755566a6d41bf8244ae6e766900ee';
const OPENCAGE_API_KEY =import.meta.env.VITE_OPENCAGE_API_KEY || '87c82f84fcd247a18a7e0133bd8ae9ef';

interface Coordinates {
  lat: number;
  lon: number;
}

interface OpenCageResponse {
  results?: Array<{
    formatted?: string;
  }>;
}

/**
 * Executes a JSON fetch request with an AbortController timeout so requests never hang indefinitely.
 */
async function fetchJsonWithTimeout<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15000
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    const text = await response.text();
    let data: T | null = null;
    if (text) {
      try {
        data = JSON.parse(text) as T;
      } catch {
        data = null;
      }
    }

    return { ok: response.ok, status: response.status, data };
  } finally {
    window.clearTimeout(timerId);
  }
}

/**
 * Checks the browser geolocation permission state safely (returns 'unsupported' if Permissions API is unavailable).
 */
async function getGeoPermissionState(): Promise<PermissionState | 'unsupported'> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return 'unsupported';
  }
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state;
  } catch {
    return 'unsupported';
  }
}

/**
 * Requests browser geolocation bounded by a strict timeout guard so ignored prompts fall back cleanly.
 */
function getBrowserCoordinates(timeoutMs: number, maximumAge: number): Promise<Coordinates | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null);
  }

  return new Promise<Coordinates | null>((resolve) => {
    let settled = false;
    const finish = (coords: Coordinates | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(guardTimer);
      resolve(coords);
    };

    const guardTimer = window.setTimeout(() => finish(null), timeoutMs);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        finish({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        });
      },
      () => finish(null),
      {
        timeout: timeoutMs,
        maximumAge,
        enableHighAccuracy: false,
      }
    );
  });
}

/**
 * Reverse geocodes latitude and longitude into a human-readable address via OpenCage.
 */
async function reverseGeocode(lat: number, lon: number, timeoutMs = 3500): Promise<string> {
  const geocodeUrl = `https://api.opencagedata.com/geocode/v1/json?key=${encodeURIComponent(
    OPENCAGE_API_KEY
  )}&q=${lat}+${lon}&pretty=1`;

  try {
    const { ok, data } = await fetchJsonWithTimeout<OpenCageResponse>(geocodeUrl, { method: 'GET' }, timeoutMs);
    if (!ok || !data?.results || data.results.length === 0) {
      return 'Address not found';
    }
    return data.results[0].formatted || 'Address not found';
  } catch {
    return 'Error retrieving location';
  }
}

/**
 * Resolves the visitor's human-readable address, returning a fallback string immediately if denied or on timeout.
 */
export async function resolveGeoAddress(timeoutMs = 4000): Promise<string> {
  const permissionState = await getGeoPermissionState();
  if (permissionState === 'denied') {
    return 'Location not available';
  }

  const maximumAge = permissionState === 'granted' ? 300_000 : 60_000;
  const coords = await getBrowserCoordinates(timeoutMs, maximumAge);
  if (!coords) {
    return 'Location not available';
  }
  return reverseGeocode(coords.lat, coords.lon);
}

/**
 * Best-effort keepalive dispatch for pagehide/visibilitychange so leads are never lost if a visitor closes the page mid-prompt.
 */
export function flushLeadOnUnload(payload: CreateLeadPayload): boolean {
  try {
    void fetch(CREATE_LEAD_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Unload flush is best-effort; errors cannot be surfaced after tab close
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Submits a lead payload to the backend `/api/leads` endpoint.
 */
export async function submitLead(payload: CreateLeadPayload): Promise<CreateLeadResponse> {
  try {
    const { ok, status, data } = await fetchJsonWithTimeout<CreateLeadResponse>(
      CREATE_LEAD_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        keepalive: true,
      },
      15000
    );

    if (!ok || !data?.success) {
      const serverMessage =
        data?.message || data?.error || `Request failed with status ${status}. Please try again.`;
      throw new Error(serverMessage);
    }

    return data;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Request timed out. Please check your connection and try again.');
    }
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Could not submit enquiry. Please try again.');
  }
}
