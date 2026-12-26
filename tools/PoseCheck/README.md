# Pose check

Shows a drawn, moving figure to the real BlazePose networks and lets the motion code of the game judge
the answer. Every scenario runs twice: once with the networks, once with the drawn joints themselves.
Both have to report the same movements and nearly the same pace.

The figure is drawn. A pass says that the networks are read correctly and that the rules can live with
their errors. It says nothing about people, clothes, light or a real camera, and nothing about speed
inside Unity.

## Needed

- .NET 8 SDK, and Python 3.12 with `numpy`, `pillow` and `onnxruntime` 1.32.0
- Two files from [Unity's page on Hugging Face](https://huggingface.co/unity/inference-engine-blaze-pose/tree/d96e13766db93eaaac6ad398d7b01f1c94c7ff6e/models)
  (Apache-2.0) in one folder outside the repository:

| File | Size | SHA-256 |
| --- | --- | --- |
| `pose_detection.onnx` | 15 MB | `72081da8481170bc6d8fafa716455ee210b61a8cefed84c67fcbbf889a4c38cf` |
| `pose_landmarks_detector_full.onnx` | 13 MB | `ae17ee8f076a5bbc28f65b939f46139c10f10c51ec4392a011e56d06d3f76c5d` |

## Run

```powershell
dotnet run --project tools/PoseCheck -- python tools/PoseCheck/networks.py C:\models whole-way last.png
```

The last argument is optional and keeps the last drawn picture. The exit code is 0 when the scenario
passed.

| Scenario | What happens |
| --- | --- |
| `whole-way` | Calibration, every movement in practice, a run, leaving the picture and coming back |
| `marching` | 40 seconds of marching without any gesture |
| `stranger` | The same, while somebody walks past behind the player |
| `in-front` | Somebody walks past in front. They may not control the game, and after a countdown every gesture works again |
| `in-front-slow`, `in-front-close` | The same with a slow person, and with one so close that they do not fit into the picture |
| `in-front-child` | The same with somebody small. They do not hide enough of the player, so the run goes on |
| `in-the-way` | The same with somebody who stops in front of the player for five seconds |
| `normal`, `noisy`, `far` | Each gesture once while marching: usual picture, strong noise, distant player |
| `mirrored`, `on-its-side` | The same with a mirrored picture and with a camera turned by 90 degrees |
| `raised-hands`, `raised-hands-far` | The same with raised hands instead of the jump, straight up to the sides, and in front of a distant player. A hop may not count |
| `raised-hands-close` | Raised hands of a player who fills the height of the picture. The hands leave it at the top |
| `interrupted`, `interrupted-hands` | A player who stands on both feet for every jump and crouch. The runner may not stop |
| `by-position`, `by-position-far` | The place decides about the lane. A jump on the right, a crouch on the left, and straight from one side to the other. Leaning may not count |
| `by-position-mirrored`, `by-position-on-its-side` | The same with a mirrored picture and with a camera turned by 90 degrees |
| `waving` | A player who jumps raises the hands as well. That may not count |
| `standing` | Each gesture once without marching. Nothing may count as a step |
| `feet-cut-off` | The feet are below the picture. The calibration has to refuse that |
