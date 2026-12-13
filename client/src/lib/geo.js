import api from './api';

/** Ask the browser for the current GPS position. */
export function currentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('This browser cannot find your location. Type the address instead.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => {
        const blocked = err?.code === 1;
        reject(
          new Error(
            blocked
              ? 'Location is blocked. Allow location for this site in the browser, then try again.'
              : 'Could not find your location. Move to an open area and try again.'
          )
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  });
}

/** GPS position turned into address fields. */
export async function locateAddress() {
  const { lat, lon } = await currentPosition();
  const res = await api.get('/geo/reverse', { params: { lat, lon } });
  return res.data;
}

/** City and state for a PIN code. */
export async function pinLookup(pin) {
  const res = await api.get(`/geo/pincode/${pin}`);
  return res.data;
}
