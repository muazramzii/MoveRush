"""The stored runs that the C# suite is held to as well."""

from dataclasses import dataclass
from pathlib import Path

_FILE = Path(__file__).parents[2] / "Assets/_Project/Tests/Simulation/Fixtures/coin_sprint_v2.txt"
KINDS = {
    1: "lane_left",
    2: "lane_right",
    3: "jump",
    4: "slide",
    5: "pace_start",
    6: "pace_stop",
    7: "slide_end",
}


@dataclass(frozen=True)
class StoredRun:
    seed: int
    digest: int
    coins: int
    distance_mm: int
    cleared: int
    crashed: bool
    ticks: int
    trace: list[tuple[int, int]]

    @property
    def events(self) -> list[dict[str, object]]:
        return [
            {"seq": index, "tick": tick, "kind": KINDS[kind]}
            for index, (tick, kind) in enumerate(self.trace, start=1)
        ]


def load() -> list[StoredRun]:
    runs = []
    for line in _FILE.read_text(encoding="utf-8").splitlines():
        if line.startswith("#"):
            continue
        *numbers, commands = line.split("|")
        trace = [(int(t), int(k)) for t, k in (pair.split(":") for pair in commands.split(","))]
        seed, digest, coins, distance, cleared, crashed, ticks = (int(n) for n in numbers)
        runs.append(StoredRun(seed, digest, coins, distance, cleared, crashed == 1, ticks, trace))
    return runs


RUNS = load()
GUIDED = [run for run in RUNS if not run.crashed]
