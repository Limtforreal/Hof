/* HOF online settings. Both keys are public by design; never put a service-account file or a secret key here.
 *  firebase      Accounts and saves (Firebase console > Project settings > Your apps). docs/cloud-save/firestore.rules
 *                keeps each player's save private.
 *  url, anonKey  Supabase, which only carries the online matches.
 * Leave `firebase` out to ship without accounts (progress stays on the device). */
window.HOF_CLOUD_CONFIG = {
  firebase: {
    apiKey: 'AIzaSyALdaUxRrBEyEoSFvZTkwYoFRbI9jUnF7I',
    authDomain: 'playhof.firebaseapp.com',
    projectId: 'playhof',
    appId: '1:312266926584:web:2fc4137db01752b0bd8e0d'
  },
  url: 'https://ftxutfsqqjqrzxerzjcs.supabase.co',
  anonKey: 'sb_publishable_McBD1ZktebzXzggowKH_LA_PiEeDWZP'
};
