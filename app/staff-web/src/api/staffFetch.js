export const staffSessionExpiredEvent = 'cinemax:staff-session-expired';

export default async function staffFetch(url, options) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  if (response.status === 401) window.dispatchEvent(new Event(staffSessionExpiredEvent));
  return response;
}
