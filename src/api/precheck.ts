// Cheap checks before uploading, so an obviously wrong file fails without a round trip.
// The engine does the real reading on the server.

export const MAX_UPLOAD_MB = 50; // the API's default limit

export async function precheckRecording(file: File): Promise<string | null> {
  if (!file.name.toLowerCase().endsWith('.json')) return 'Please upload a .json recording file.';
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `The file is over the ${MAX_UPLOAD_MB} MB upload limit.`;
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return "That file isn't valid JSON.";
  }
  const schema = (data as { schema?: unknown } | null)?.schema;
  if (typeof schema !== 'string' || !schema.startsWith('colonist-session-collector/')) {
    return "That isn't a Colonist Collector recording (expected schema colonist-session-collector/...).";
  }
  return null;
}
