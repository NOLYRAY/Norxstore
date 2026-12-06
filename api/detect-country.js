import { applyCorsHeaders } from './_pushStore.js';

const SUPPORTED_COUNTRIES = new Set(['ID', 'MY', 'SG']);

function normalizeCountryCode(raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (SUPPORTED_COUNTRIES.has(code)) return code;
  return null;
}

function detectFromAcceptLanguage(headerVal) {
  const raw = String(headerVal || '').trim().toLowerCase();
  if (!raw) return null;
  const tags = raw.split(',').map(part => part.split(';')[0].trim()).filter(Boolean);
  for (const tag of tags) {
    if (tag === 'ms-my' || tag === 'ms' || tag === 'en-my' || tag === 'zh-my' || tag === 'ta-my') return 'MY';
    if (tag === 'en-sg' || tag === 'zh-sg' || tag === 'ms-sg' || tag === 'ta-sg') return 'SG';
    if (tag === 'id-id' || tag === 'id' || tag === 'in-id' || tag === 'in') return 'ID';
  }
  return null;
}

export default async function handler(req, res) {
  applyCorsHeaders(res);
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const headers = req.headers || {};
  const queryCountry = req.query && req.query.country ? normalizeCountryCode(req.query.country) : null;
  if (queryCountry) {
    return res.status(200).json({
      success: true,
      country: queryCountry,
      rawCountry: queryCountry,
      source: 'query'
    });
  }

  const geoHeaderNames = [
    'x-vercel-ip-country',
    'cf-ipcountry',
    'x-country-code',
    'x-geo-country',
    'x-appengine-country'
  ];

  let rawCountry = '';
  let source = 'none';
  let detected = null;

  for (const hName of geoHeaderNames) {
    const val = headers[hName];
    if (val && typeof val === 'string' && val.trim() && val.trim().toUpperCase() !== 'XX') {
      rawCountry = val.trim().toUpperCase();
      detected = normalizeCountryCode(rawCountry);
      source = hName;
      break;
    }
  }

  if (!detected && !rawCountry) {
    const langCountry = detectFromAcceptLanguage(headers['accept-language']);
    if (langCountry) {
      detected = langCountry;
      rawCountry = langCountry;
      source = 'accept-language';
    }
  }

  return res.status(200).json({
    success: true,
    country: detected,
    rawCountry: rawCountry || null,
    source
  });
}
