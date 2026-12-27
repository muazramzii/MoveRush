# Changelog

Each entry links the pull request with the details.

## 0.1.0

The first version to try: MoveRush in the browser, played with the body in front of a webcam or with the keyboard. Eight
Malaysian worlds, three runners, original music, endless and timed runs, a training and a challenge of the week.

![A training run. The corner shows a drawn player between the lines for left, middle and right](https://raw.githubusercontent.com/muazramzii/MoveRush/v0.1.0/Documentation/images/camera.jpg)

![Choosing between the worlds](https://raw.githubusercontent.com/muazramzii/MoveRush/v0.1.0/Documentation/images/worlds.jpg)

**To play**, unpack the archive and follow `START.txt`. For a television and the place of the camera, see
[Playing on a television](https://github.com/muazramzii/MoveRush/blob/v0.1.0/Documentation/TV_SETUP.md).

| Tried on | Result |
| --- | --- |
| Windows 11, Chrome 159, GTX 1650 Max-Q | 30 poses and 60 pictures a second in 1080p, 32 of 32 movements of a drawn player |
| The same for 15 minutes, twice | Once 28.5 to 30.5 poses a second all the time, once with a dip below 25 whose cause is not known |
| The same on Intel UHD | 60 pictures a second at low quality |
| Linux, Chrome, no graphics card | Every automatic test passes, the picture is slow |
| Edge, Firefox, Safari, macOS, phones with a camera, television sets | Not tried |

**What nobody has checked yet**

- More than one person in front of a real camera. The first one found the game smooth, but steps to the side were lost
  and ducks came late. Both are mended and were tried with a drawn figure only, like all numbers here. The sensitivity
  may need tuning.
- The delay that the camera and the television add.
- How the music and the sounds feel. They were measured, not judged by ear.
- The Unity version. It has never been opened in an editor and is not part of the archive.

The challenge of the week needs [a server of your own](https://github.com/muazramzii/MoveRush/blob/v0.1.0/Documentation/DOCKER_DEPLOYMENT.md).
There is no public one. The other limits are in the
[known issues](https://github.com/muazramzii/MoveRush/blob/v0.1.0/Documentation/KNOWN_ISSUES.md).

### Added

- Foundation and keyboard runner: state machine, save system, lanes, jump, slide, coins, obstacles.
  Type-checked only.
- EditMode tests for the rules ([#2](https://github.com/muazramzii/MoveRush/pull/2)).
- Coin Sprint: fixed course, integer rules, replay from a command trace
  ([#6](https://github.com/muazramzii/MoveRush/pull/6)).
- Ranked backend with accounts, weekly challenge, replay check, leaderboards, progression and Docker
  stack ([#8](https://github.com/muazramzii/MoveRush/pull/8)).
- Recognition of leaning, jumping, crouching and marching from body poses
  ([#10](https://github.com/muazramzii/MoveRush/pull/10)).
- Online client with sign-in, ranked runs, a waiting list for lost connections and leaderboards
  ([#12](https://github.com/muazramzii/MoveRush/pull/12)).
- The way from the camera to a run, with practice, countdown and recovery, and a real-time Coin Sprint
  that records its trace ([#14](https://github.com/muazramzii/MoveRush/pull/14)).
- Reading the output of the BlazePose networks, and a tool that checks it with a drawn figure
  ([#18](https://github.com/muazramzii/MoveRush/pull/18)).
- Raising both hands instead of jumping, chosen by the player before a run
  ([#23](https://github.com/muazramzii/MoveRush/pull/23)).
- Standing in a lane instead of leaning, chosen by the player before a run
  ([#26](https://github.com/muazramzii/MoveRush/pull/26)).
- A local test page to play Coin Sprint with a webcam or the keyboard, on the game's own rules and
  recognition ([#30](https://github.com/muazramzii/MoveRush/pull/30)).
- The game in the browser, with a camera, a 3D picture, guided practice, crash and result screens and settings.
  It replaces the test page of #30 ([#34](https://github.com/muazramzii/MoveRush/pull/34)).
- The challenge of the week in the browser game: accounts, ranked runs that wait for a lost connection, and
  leaderboards ([#36](https://github.com/muazramzii/MoveRush/pull/36)).
- Two worlds to run through, Sawah Sprint and Kampung Express, a choice of worlds with a record for each, and a new
  home screen ([#40](https://github.com/muazramzii/MoveRush/pull/40)).
- Three runners, Ari, Nia and Rafi, with a choice of skin tone and headwear, and livelier movements
  ([#42](https://github.com/muazramzii/MoveRush/pull/42)).
- Original music that grows with the run, a sound for every place and movement, four volumes and a key to turn it off
  ([#44](https://github.com/muazramzii/MoveRush/pull/44)).
- Six more worlds, each with its own light, places, obstacles, song and ambience: Metro Rush, Heritage Dash, Coastal
  Rush, Borneo Adventure, Penang Street Run and Sarawak River Trail
  ([#46](https://github.com/muazramzii/MoveRush/pull/46)).
- Endless runs with a gentle start, runs of 60 and 120 seconds, and a training that says which movement comes next.
  Each has a record of its own, and settings can be opened from a paused run
  ([#48](https://github.com/muazramzii/MoveRush/pull/48)).
- The camera is set up in three steps: clear a space, check the position inside an outline, and try the movements that
  the runner shows. Players who have done it go straight to a run, and the settings lead back to the movements
  ([#51](https://github.com/muazramzii/MoveRush/pull/51)).
- A stamp for every world, clothes that the stamps open, confetti at the finish, coins that fly to the counter, and a
  podium for the first three of a leaderboard ([#52](https://github.com/muazramzii/MoveRush/pull/52)).
- Full screen with a button or the key `F`, and a guide for playing on a television
  ([#54](https://github.com/muazramzii/MoveRush/pull/54)).
- During a run a corner shows the player as the camera sees them, the lines that change the lane, and every movement
  that was recognised ([#56](https://github.com/muazramzii/MoveRush/pull/56)).
- After a run and in a pause a swipe of one hand moves the choice, also between the worlds, and both hands up press it.
  Nobody has to walk to the laptop for the next run ([#58](https://github.com/muazramzii/MoveRush/pull/58)).

### Changed

- The camera picture has three named places, left, middle and right. The runner is in the lane of the place in which the
  player is. Before, the lines went along with the player, which can still be chosen
  ([#60](https://github.com/muazramzii/MoveRush/pull/60)).
- Coin Sprint has new rules, ruleset 2: the first hit ends the run, and the runner ducks for as long as the
  player does. Results of ruleset 1 keep their own boards
  ([#32](https://github.com/muazramzii/MoveRush/pull/32)).

### Fixed

- A duck right after a change of lanes came late, up to 0.6 seconds after a step with a small hop. It is now seen while
  the body goes down, and bending the back counts too ([#60](https://github.com/muazramzii/MoveRush/pull/60)).
- The first result screen stopped the picture and the camera for half a second and more
  ([#62](https://github.com/muazramzii/MoveRush/pull/62)).
- Resuming a paused run reset it, the combo bonus never reached the score, and obstacle density never
  rose ([#4](https://github.com/muazramzii/MoveRush/pull/4)).
- Small steps did not count, feet below the picture were accepted by the calibration, and its advice
  flickered ([#18](https://github.com/muazramzii/MoveRush/pull/18)).
- Somebody who walked past in front of the player changed lanes for them
  ([#20](https://github.com/muazramzii/MoveRush/pull/20)).
- The runner stopped for about half a second whenever the player jumped or crouched, a hop with uneven
  feet started it, and after a step away from the camera every second quick jump was lost
  ([#24](https://github.com/muazramzii/MoveRush/pull/24)).
- Arcade rows could demand a move over two lanes, long obstacles took away time to react, and nobody was
  hit inside an obstacle. Every arcade run has a seed now that brings its track back
  ([#28](https://github.com/muazramzii/MoveRush/pull/28)).
- Long names of worlds were cut off in English, the chosen world was out of sight, the numbers of a run were hard to
  read in front of clouds, and the settings took up to a second to open
  ([#54](https://github.com/muazramzii/MoveRush/pull/54)).
- A step to the side was taken for a lean, so the step back and a second step were lost. A short standstill of the
  computer no longer looks as if the player had left ([#56](https://github.com/muazramzii/MoveRush/pull/56)).

### Security

- Editor pin moved to 6000.0.58f2 because of CVE-2025-59489
  ([#4](https://github.com/muazramzii/MoveRush/pull/4)).
