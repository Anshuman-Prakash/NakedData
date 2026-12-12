// Turns an axios error into one sentence a user can act on.
export function errorMessage(error, fallback) {
  const response = error?.response;
  if (!response) return "Could not reach the server. Check your connection and try again.";
  if (response.status === 502 || response.status === 503) {
    return "The server is starting up or restarting. Try again in a minute.";
  }
  const detail = response.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  return fallback;
}
