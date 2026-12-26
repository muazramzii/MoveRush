# Changelog

Nothing has been released yet. Each entry links the pull request with the details.

## Unreleased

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

### Changed

- Coin Sprint has new rules, ruleset 2: the first hit ends the run, and the runner ducks for as long as the
  player does. Results of ruleset 1 keep their own boards
  ([#32](https://github.com/muazramzii/MoveRush/pull/32)).

### Fixed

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

### Security

- Editor pin moved to 6000.0.58f2 because of CVE-2025-59489
  ([#4](https://github.com/muazramzii/MoveRush/pull/4)).
