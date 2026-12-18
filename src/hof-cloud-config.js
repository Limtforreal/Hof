/* HOF cloud save settings. Paste the two values from your Supabase project:
 * Project Settings > API > Project URL, and the "anon" / publishable key.
 * The anon key is meant to be public; the row-level security policies in
 * docs/cloud-save/schema.sql are what keep each player's save private.
 * Leave both empty to ship without cloud save (progress stays on the device). */
window.HOF_CLOUD_CONFIG = {
  url: 'https://ftxutfsqqjqrzxerzjcs.supabase.co',
  anonKey: 'sb_publishable_McBD1ZktebzXzggowKH_LA_PiEeDWZP'
};
