// ---------- Online play: your Firebase project ----------
// Online lobbies run through a Firebase Realtime Database that you own. Follow ONLINE_SETUP.md: it makes the
// project, turns on Anonymous sign-in and the Realtime Database, and tells you which two values to paste here.
// Then run `python build.py` and the Online card works. Until both are filled in, the Online card says that
// online play is not set up yet. (These values are not secret: every web game that uses Firebase ships them.
// What keeps your database safe are the rules in database.rules.json, which ONLINE_SETUP.md has you publish.)
const ONLINE = {
  apiKey: '',        // like 'AIzaSyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q'
  databaseURL: '',   // like 'https://grand-st-louis-default-rtdb.firebaseio.com'
  maxPlayers: 4,     // how many people can be in one lobby (more costs more of Firebase's free allowance)
};
