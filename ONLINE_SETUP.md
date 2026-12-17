# Setting up online play (Firebase)

Online play is ready in the game. The only thing missing is a free Firebase project for the lobbies to run through. This guide takes about fifteen minutes and needs no credit card.

You will:

1. make a Firebase project,
2. add a web app and copy its apiKey,
3. turn on Anonymous sign-in,
4. make a Realtime Database,
5. paste two values into the game and rebuild it,
6. publish the database rules,
7. try it with two windows,
8. (optional) put the game on the web so friends can play from a link.

The game talks to Firebase directly over the web, with no Firebase library added to the page, so `index.html` stays one self-contained file.

---

## 1. Make a Firebase project

1. Go to <https://console.firebase.google.com> and sign in with a Google account.
2. Click **Create a project** (or **Add project**).
3. Name it, for example `grand-st-louis`. Firebase gives it a project ID such as `grand-st-louis` or `grand-st-louis-1a2b3`; you will see it in the address later.
4. When it asks about **Google Analytics**, switch it **off**. The game does not use it.
5. Click **Create project**, wait for it, then **Continue**.

You stay on the free **Spark** plan unless you choose to upgrade, so there is nothing to pay.

## 2. Add a web app, and copy its apiKey

A new project has no key to show until you tell Firebase a web app will use it. Adding one takes a minute.

1. On the project's home page (**Project Overview**, top left), find the row of round app buttons under *Get started by adding Firebase to your app*, and click the **`</>`** one (Web). If you do not see the row, click **+ Add app** and pick **`</>`**.
2. Give it a nickname, for example `Grand St Louis`. Leave **Also set up Firebase Hosting** unticked (step 8 does that, if you want it). Click **Register app**.
3. Firebase shows some code with a block like this:

   ```js
   const firebaseConfig = {
     apiKey: "AIzaSyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q",
     authDomain: "grand-st-louis.firebaseapp.com",
     projectId: "grand-st-louis",
     ...
   };
   ```

   Copy the **apiKey** value (the text between the quotes, starting `AIza`). That is the one you need. You do not need any of the rest of this code: the game talks to Firebase on its own, so skip the *npm install firebase* part and click **Continue to console**.
4. Lost it? Click the **gear icon** next to **Project Overview**, then **Project settings**. Under **Your apps** at the bottom of the **General** tab, the same block is under **SDK setup and configuration** (choose **Config**). The same key is also shown near the top as **Web API Key**.

The **projectId** is in that block too, and in the address bar (`console.firebase.google.com/project/<projectId>/...`). The game does not need it; you only need it if you set up Hosting (step 8).

The key is not a password. Every website that uses Firebase sends it to the browser. What protects your database are the rules in step 6.

## 3. Turn on Anonymous sign-in

Every player gets a private ID without making an account, and the database rules use it to let each player change only their own data.

1. In the left menu, open **Build**, then **Authentication**. (If you do not see **Build**, use the search box at the top of the console and type *Authentication*.)
2. Click **Get started**.
3. Open the **Sign-in method** tab.
4. Click **Anonymous**, switch **Enable** on, and click **Save**.

## 4. Make a Realtime Database

1. In the left menu, open **Build**, then **Realtime Database** (not *Firestore Database*: that is a different product).
2. Click **Create Database**.
3. Pick a location near you and your friends (`United States (us-central1)` is fine), then **Next**.
4. Choose **Start in locked mode**, then **Enable**.
5. At the top of the **Data** tab is your database's address, for example:
   - `https://grand-st-louis-default-rtdb.firebaseio.com/`, or, for locations outside the US,
   - `https://grand-st-louis-default-rtdb.europe-west1.firebasedatabase.app/`

   Copy it. This is your **databaseURL**.

## 5. Put the two values in the game

1. Open `src/01c_online.js` in your editor. It looks like this:

   ```js
   const ONLINE = {
     apiKey: '',        // like 'AIzaSyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q'
     databaseURL: '',   // like 'https://grand-st-louis-default-rtdb.firebaseio.com'
     maxPlayers: 4,     // how many people can be in one lobby (more costs more of Firebase's free allowance)
   };
   ```

2. Paste your apiKey (step 2) between the quotes after `apiKey:`, and your database address after `databaseURL:`. Keep the quotes.
3. Rebuild the game from the repository folder:

   ```bash
   python build.py --check
   ```

## 6. Publish the database rules

The rules decide who may read and write what:

- you must be signed in;
- only the person who made a lobby (its host) can start it, close it, or send the city;
- each player can write only their own data;
- nobody can list everyone's lobbies;
- a lobby left behind for half an hour can be reused.

To publish them:

1. In the Firebase console, open **Realtime Database**, then the **Rules** tab.
2. Delete what is in the box.
3. Open `database.rules.json` (in the repository folder, next to `index.html`), copy all of it, and paste it into the box.
4. Click **Publish**.

## 7. Try it

1. Open `index.html` in Chrome (or Edge or Firefox).
2. Click **Play**, then the **Online** card in the middle.
3. Type a name and click **Create lobby**. A five-letter code appears, for example `K7MQX`.
4. Open `index.html` in a **second window**. Each window or tab is a separate player.
5. In the second window choose **Play**, then **Online**, type the code, and click **Join**.
6. Both names appear in the lobby. In the first window click **Start**.

The second window shows *Getting the city from the host* for a second or two, then both players are in the same city: the same traffic, the same people, each other's cars.

### How online play works

- **The host's game runs the city.** The traffic, the parked cars, the people, the buses, the trains and the time of day are made by the host's game, around every player, and sent to everyone else about seven times a second. So everyone sees the same things in the same places.
- **Each player runs their own things.** Your character, the car or plane you drive, your garage cars, the tank, and the police after you are run by your game. Everyone has their own wanted level.
- **Touching something takes it over.** When you get into a traffic car, bump it, shoot it, or point a gun at someone, your game takes it over, so it reacts to you at once. Everyone else then sees it follow you.
- **Hits and explosions reach everyone.** Shots, explosions, crates being picked up and the nuke are sent to every player, and each game applies them to its own things.
- **Joining late works.** You can join with the code while the game is already running.
- **The host leaving ends it.** If the host closes the lobby or closes the tab, everyone is sent back to the title.
- **The pause menu does not stop anything.** Online, the game goes on behind the pause menu, the map and the shops. The pause menu's last button leaves the lobby; for the host, it closes the lobby.
- **Hold Tab** to see who is in the lobby, their wanted stars and the lobby code.
- **Your progress is your Sandbox save.** Money, guns and cars bought online are saved to your Sandbox game.

## 8. (Optional) Put the game on the web

Friends can open `index.html` from their own computer: your settings are built into the file, so it connects to your Firebase project wherever it is opened. Just send them the file.

To get a link instead, use Firebase Hosting (also free):

1. Install **Node.js** (the LTS version) from <https://nodejs.org>.
2. Install the Firebase tools:

   ```bash
   npm install -g firebase-tools
   ```

3. Sign in (a browser window opens):

   ```bash
   firebase login
   ```

4. In the repository folder, choose your project (pick it from the list, and call it `default` when asked):

   ```bash
   firebase use --add
   ```

5. Publish the game and the rules:

   ```bash
   firebase deploy --only hosting,database
   ```

   It prints a **Hosting URL**, such as `https://grand-st-louis.web.app`. Send that link to your friends.

After every change: run `python build.py --check`, then `firebase deploy --only hosting`. Hosting only uploads `index.html`; `firebase.json` leaves out the source, the tests and the tools.

---

## What it costs: the free Spark plan

- The game sends small packets: about 25 KB a second from the host, and about the same arriving at each other player. That is roughly **100 MB per player per hour**, not counting the host.
- The free plan allows **10 GB of downloads a month**, which is about **100 player-hours**. Two friends playing an hour a day fits easily.
- If the month's allowance runs out, online play stops working until the next month. Nothing is charged on the Spark plan.
- Each player keeps three connections open. The free plan allows 100 at once, so about 30 people can be playing across all your lobbies at the same time.
- `maxPlayers` in `src/01c_online.js` caps how many people fit in one lobby (4 to begin with). The city's packets are sent once and read by everyone, so each extra player costs more.

You can see how much has been used in the console, under **Realtime Database**, on the **Usage** tab.

## If something goes wrong

The Online panel shows what Firebase said. In plain words:

| The game says | What to do |
| - | - |
| *Online play is not set up yet* | `src/01c_online.js` is still empty, or you did not run `python build.py` after filling it in (step 5). |
| *Anonymous sign-in is not turned on* | Step 3. |
| *The apiKey in 01c_online.js is not right* | Copy the apiKey again (step 2). Make sure it is inside the quotes, with no spaces. |
| *Firebase said no. Check that the database rules are published* | Step 6. Make sure you clicked **Publish**. |
| *Could not reach Firebase* | Check your internet and the `databaseURL` (step 4). It must start with `https://`. |
| *There is no lobby with the code ...* | Check the code. Lobbies end when their host leaves. |
| *That lobby is on a different version of the game* | Everyone needs the same `index.html`. Send your friends the new one, or deploy it again. |
| *That lobby is full* | Raise `maxPlayers` in `src/01c_online.js` and rebuild (everyone needs the new file). |
| *Lost the host* | The host closed the game or lost their connection. Make a new lobby. |

If GitHub warns about a "Google API key" in `src/01c_online.js`, that is expected: as step 2 says, this key is meant to be public, and the rules protect the database. You can dismiss the alert.

## Testing (for the tests in `tests/`)

- `python tests/online.py` plays a two-player game in the test browser against `tests/net_mock.py`, a small stand-in for Firebase that the test starts itself. It needs nothing else installed.
- `python tests/online.py --emu` runs the same against Google's real Firebase emulator, which also checks the database rules. Start the emulator first, in the repository folder (it needs Java and Node.js; firebase-tools 13 works with Java 21):

  ```bash
  npx firebase-tools@13 emulators:start --only auth,database --project demo-gsl
  ```
