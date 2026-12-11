const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map();

const normalizeIfsc = (value) => String(value || '').trim().toUpperCase();

async function fetchIfsc(code) {
  const cached = cache.get(code);

  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return cached.payload;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(`https://ifsc.razorpay.com/${code}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`IFSC service responded with ${response.status}`);
    }

    const data = await response.json();
    const payload = {
      ifsc: data.IFSC || code,
      bank: data.BANK || '',
      branch: data.BRANCH || '',
      address: data.ADDRESS || '',
      city: data.CITY || '',
      district: data.DISTRICT || '',
      state: data.STATE || '',
      contact: data.CONTACT || '',
      micr: data.MICR || '',
      upi: Boolean(data.UPI)
    };

    cache.set(code, { payload, savedAt: Date.now() });
    return payload;
  } finally {
    clearTimeout(timer);
  }
}

export function registerIfscRoutes({ app, requireDatabase, requireAuth }) {
  // Bank + branch lookup used to auto-fill bank details from an IFSC code.
  app.get('/api/ifsc/:code', requireDatabase, requireAuth, async (req, res) => {
    const code = normalizeIfsc(req.params.code);

    if (!IFSC_PATTERN.test(code)) {
      return res.status(400).json({ error: 'Enter a valid 11-character IFSC code.' });
    }

    try {
      const payload = await fetchIfsc(code);

      if (!payload) {
        return res.status(404).json({
          error: 'IFSC not found. Check the code and fill bank details manually.'
        });
      }

      return res.json(payload);
    } catch (error) {
      const timedOut = error?.name === 'AbortError';

      console.error('IFSC lookup failed:', error.message);

      return res.status(502).json({
        error: timedOut
          ? 'IFSC lookup timed out. Fill bank details manually.'
          : 'IFSC lookup is unavailable right now. Fill bank details manually.'
      });
    }
  });
}
