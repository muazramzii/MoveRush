# Playtest

A local page to play Coin Sprint with a webcam or the keyboard, before there is a scene in Unity. The run,
the calibration, the movements and the countdown are the game's own code. The page only draws them. It
shows nothing of how the game will look, and no result is ranked or stored.

The text on the page is in Malay.

## Camera

- It starts only after a click on "Main dengan kamera" and the browser's own question.
- The pictures go to this program on the same computer. They stay in memory until the next one arrives.
  Nothing is written to disk, and nothing leaves the computer.
- The server listens on `localhost` only and refuses connections that other websites open.

## Needed

The same as for [PoseCheck](../PoseCheck/README.md): the .NET 8 SDK, Python with three packages, and a folder
with the two models. For the keyboard, the SDK is enough.

## Run

```powershell
dotnet run --project tools/Playtest -- python tools/PoseCheck/networks.py C:\models
```

Then open <http://localhost:5180>. Without the three arguments, only the keyboard works.

## What to try with the camera

Stand two to three metres away, with the feet in the picture, and turn up the light.

1. Does the measuring at the start finish? Which advice stays on the screen?
2. Does each movement count in practice at the first try?
3. Does the runner keep running while you march, and stop when you stop?
4. Do movements count that you did not make? The numbers after the run help.
5. Is the runner late? The line below the picture shows poses per second and the time for one picture.

A laptop on battery power is much slower: one picture took 35 to 45 ms there, and over 100 ms while other
programs were busy. The page says when the computer is too slow. It draws the pose over the picture, so
wrong joints are visible too.

If left and right are the wrong way round, the camera mirrors its pictures. There is a box for that in
the menu.
