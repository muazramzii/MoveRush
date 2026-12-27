# Playing on a television

A laptop, its webcam or one on a USB cable, and an HDMI cable are enough. The game runs on the laptop, and the
television only shows it. This was written from the settings of Windows 11 and Chrome. **Nobody has played on a
television yet**, so tell us what does not fit.

## Connect

1. Plug the laptop into its charger. On battery power the camera is read more slowly.
2. Connect the HDMI cable, press `Win` + `P` and choose **Second screen only** or **Duplicate**.
3. Switch the television to **Game mode**. Most televisions otherwise work on every picture first, and that delay adds to
   every movement.
4. If the edges are cut off, look for **Screen fit**, **Just scan** or **1:1** in the picture settings of the television.
   The game keeps its text and buttons away from the edge.
5. In `Settings > System > Display`, choose 1920 × 1080 and 60 Hz. More pixels cost speed and are hard to see from the sofa.
6. In `Settings > System > Sound`, choose the television as the output.

## Place the camera

- In the middle, right below or above the picture, so that you look at the runner and the camera at once.
- At hip height if possible, level and not turned on its side.
- Two to three metres in front of you. The whole body has to fit, with room above the head for a jump.
- Light in front of you, not a window behind you.
- Nobody else in the picture. The game waits when somebody walks in front of you.

Clear at least one metre to your left and right, and wear shoes that do not slip. Loose carpets and pets are the usual
surprise.

## Start

1. Start the game on the laptop ([how](../README.md#play)) and open its address in Chrome or Edge.
2. Press `F`, or the button with the four corners on the home screen. The settings have it too. `F` or `Esc` brings the
   browser back, and a run waits for you then.
3. Choose **Mula lari** (Start run) and allow the camera. The game speaks Malay at first, and **Tetapan** (Settings) has English.
4. Follow the three steps on the screen. To start, hold up both hands.
5. After a run, or in a pause, the corner shows what your hands do. **Both hands up** press the marked button, at first
   **Main lagi** (Play again). **A swipe of one hand** to the left or right marks another one, or shows another world.
   Nobody has to go to the laptop.

A browser gives the camera only to `localhost` and to HTTPS addresses. The browser inside a television would reach the
game over the network at a plain address. It could show the game but not see you. Use the laptop.

## Without the internet

The first start needs the internet once, to fetch the parts of the game and the pose model. After that everything runs
on the laptop: all worlds, all ways to play, music, stamps and records. Only the challenge of the week needs
[its server](DOCKER_DEPLOYMENT.md), which can run on the same laptop. A finished challenge run waits in the browser until
the server can be reached.

## When something is wrong

| What you see | What helps |
| --- | --- |
| The camera is refused | The camera sign in the address bar, then **Allow**, and `Settings > Privacy & security > Camera` in Windows |
| The camera is busy | Close video calls and the camera app |
| The runner goes to the wrong lane | Look at the picture in the lower right corner. The runner is in the lane of the place that is lit, and your chest decides which one that is. If the middle is not where you stand, measure again. The settings make smaller movements count, or take the lines along with you |
| A swipe does not count | Let the other hand hang down. Move the hand from one side of the body to the other, between hip and eyes, in about half a second |
| "Step back a little" does not go away | Tilt the camera down, or put it lower. The feet have to be in the picture |
| Left and right are swapped | **Swap left and right** in the settings |
| Movements come late | Game mode, the charger, fewer programs, then a lower **Graphics quality** in the settings |
| A small movement counts too early, or a clear one does not count | The sensitivity in the settings. **Try the movements with the camera** shows the effect |
| The picture is not smooth | **Graphics quality**, **Low** in the settings |
| No sound | The sound output of Windows, then the key `M` |
