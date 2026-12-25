# Known issues

## Blocking

| Issue | Effect | Needed |
| --- | --- | --- |
| No Unity editor on the development machine | No scenes, prefabs, build or screenshot. Unity code was only type-checked against hand-written stubs | Owner installs Unity ([STATUS.md](STATUS.md)) |
| No camera access and no pose model | Nobody can play with their body yet | The editor, then [D14](DECISIONS.md) |

## Open

| Issue | Effect |
| --- | --- |
| Arcade spawner guarantees a free lane per row, but not a reachable one | A row can demand a move over two lanes. Coin Sprint does not have this problem |
| Arcade obstacles are checked only when they are entered | Standing up inside an obstacle is not punished |
| Arcade runs use Unity's random numbers | They cannot be repeated or ranked |
| Thresholds for movements were tested with drawn poses only | They will need tuning with people |
| Recognition of drawn poses is reliable up to 8% point error; at 12% about half of the gestures is missed | A poor camera or bad light may not be playable |
| Players sign in again after every restart | Tokens are not stored yet ([D12](DECISIONS.md)) |
| Accounts cannot be recovered | A forgotten password means a new account |
| The server cannot prove that a person moved | Boards are friendly competition ([SECURITY_REPORT.md](SECURITY_REPORT.md)) |

## For the owner to decide

- The repository has no licence. Others may read the code but have no right to use it.
- Online play needs a public server. None exists, and none will be created without approval.
