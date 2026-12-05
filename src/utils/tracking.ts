import type { DeviceType, TrackingDetails } from '../types';

const TRACKING_STORAGE_KEY = 'adunnati_tracking_details';

const DEFAULT_TRACKING_DETAILS: TrackingDetails = {
  trackingKey: 'adunnati',
  source: 'adunnati-website',
  utmMedium: '',
  utmCampaign: '',
  pageUrl: '',
};

/**
 * Splits a full name string into firstName and lastName, matching backend expectations.
 */
export function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] || '';
  const lastName = parts.slice(1).join(' ') || '';
  return { firstName, lastName };
}

/**
 * Detects the visitor's device category from the browser user agent.
 */
export function getDeviceType(): DeviceType {
  if (typeof navigator === 'undefined') return 'Desktop';
  const ua = navigator.userAgent || '';

  if (/Tablet|iPad|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobi/i.test(ua))) {
    return 'Tablet';
  }
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) {
    return 'Mobile';
  }
  return 'Desktop';
}

function readStoredTracking(): Partial<TrackingDetails> {
  try {
    const raw = window.sessionStorage.getItem(TRACKING_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Partial<TrackingDetails>) : {};
  } catch {
    return {};
  }
}

function writeStoredTracking(details: TrackingDetails): void {
  try {
    window.sessionStorage.setItem(TRACKING_STORAGE_KEY, JSON.stringify(details));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function getFirstParam(params: URLSearchParams, keys: string[]): string {
  for (const key of keys) {
    const val = params.get(key)?.trim();
    if (val) return val;
  }
  return '';
}

/**
 * Reads UTM and tracking query parameters from the URL (falling back to sessionStorage and Adunnati defaults).
 */
export function getTrackingDetails(): TrackingDetails {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_TRACKING_DETAILS };
  }

  const params = new URLSearchParams(window.location.search);
  const stored = readStoredTracking();

  const urlTrackingKey = getFirstParam(params, ['tk', 'trackingKey', 'tracking_key']);
  const urlSource = getFirstParam(params, ['utm_source', 'utmSource', 'source', 'src']);
  const urlMedium = getFirstParam(params, ['utm_medium', 'utmMedium', 'medium']);
  const urlCampaign = getFirstParam(params, ['utm_campaign', 'utmCampaign', 'campaign']);

  const canReuseStored =
    !urlTrackingKey || !stored.trackingKey || urlTrackingKey === stored.trackingKey;
  const base = canReuseStored ? stored : {};

  const resolved: TrackingDetails = {
    trackingKey: urlTrackingKey || base.trackingKey || DEFAULT_TRACKING_DETAILS.trackingKey,
    source: urlSource || base.source || DEFAULT_TRACKING_DETAILS.source,
    utmMedium: urlMedium || base.utmMedium || DEFAULT_TRACKING_DETAILS.utmMedium,
    utmCampaign: urlCampaign || base.utmCampaign || DEFAULT_TRACKING_DETAILS.utmCampaign,
    pageUrl: window.location.href || base.pageUrl || DEFAULT_TRACKING_DETAILS.pageUrl,
  };

  if (urlTrackingKey || urlSource || urlMedium || urlCampaign) {
    writeStoredTracking(resolved);
  }

  return resolved;
}
