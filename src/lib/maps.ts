/** Google Maps with the way there from where you are. This link opens the app if it is on the phone, or the website. No key needed. */
export const directionsTo = (place: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place.trim().replace(/\s+/g, ' '))}`;
