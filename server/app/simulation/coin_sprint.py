"""Coin Sprint ruleset 1, the server side of ``MoveRush.Simulation.CoinSprint``.

The server never accepts a coin total. It replays the player's commands here and counts the coins
itself, so this module has to match the C# implementation bit for bit. Both are held to the same
stored runs in ``Assets/_Project/Tests/Simulation/Fixtures``.
"""

from collections.abc import Sequence
from dataclasses import dataclass, field
from enum import IntEnum
from functools import lru_cache

RULESET_VERSION = 1
TICK_RATE = 50
DURATION_TICKS = 120 * TICK_RATE
DURATION_MS = DURATION_TICKS * 1000 // TICK_RATE

MAX_TRACE_ENTRIES = 2000
MAX_COMMANDS_PER_TICK = 4

_LANES = 3
_START_LANE = 1
_LANE_CHANGE_TICKS = 8
_JUMP_TICKS = 36
_SLIDE_TICKS = 40
_RECOVERY_TICKS = 5
_STUMBLE_TICKS = 40
_FIRST_ROW_MM = 20_000
_COURSE_LENGTH_MM = 720_000
_MIN_ROW_TICKS = 75
_ROW_TICKS_SPREAD = 26
_INTRO_ROWS = 4
_MAX_CONSECUTIVE_ACTIONS = 2
_COIN_MARGIN_TICKS = 20
_GATE_HALF_DEPTH_MM = 300
_BLOCK_HALF_DEPTH_MM = 1_500

_MASK = 0xFFFFFFFFFFFFFFFF


class Hazard(IntEnum):
    NONE = 0
    BLOCK = 1
    LOW = 2
    HIGH = 3


class Command(IntEnum):
    LEFT = 1
    RIGHT = 2
    JUMP = 3
    SLIDE = 4
    PACE_START = 5
    PACE_STOP = 6


class TraceError(ValueError):
    """The submitted commands break a structural limit."""


class _Random:
    """SplitMix64 with an independent stream per row."""

    def __init__(self, seed: int, stream: int) -> None:
        self._state = (seed * 0xD1342543DE82EF95 + stream * 0xAF251AF3B0F025B5) & _MASK

    def next(self, bound: int) -> int:
        self._state = (self._state + 0x9E3779B97F4A7C15) & _MASK
        z = self._state
        z = ((z ^ (z >> 30)) * 0xBF58476D1CE4E5B9) & _MASK
        z = ((z ^ (z >> 27)) * 0x94D049BB133111EB) & _MASK
        z ^= z >> 31
        return ((z >> 32) * bound) >> 32


@dataclass(frozen=True, slots=True)
class Row:
    distance_mm: int
    guide_lane: int
    hazards: tuple[Hazard, ...]


@dataclass(frozen=True, slots=True)
class Coin:
    distance_mm: int
    lane: int
    airborne: bool


@dataclass(frozen=True, slots=True)
class Course:
    seed: int
    rows: tuple[Row, ...]
    coins: tuple[Coin, ...]

    def digest(self) -> int:
        value = 14695981039346656037
        for row in self.rows:
            value = _mix(value, row.distance_mm)
            for hazard in row.hazards:
                value = _mix(value, hazard)
        for coin in self.coins:
            value = _mix(value, coin.distance_mm)
            value = _mix(value, coin.lane * 2 + int(coin.airborne))
        return value


@dataclass(frozen=True, slots=True)
class RunResult:
    coins: int
    distance_mm: int
    cleared: int
    hits: int
    best_combo: int

    @property
    def score(self) -> int:
        return self.coins * 10 + self.distance_mm // 1000 * 2 + self.best_combo * 50


def speed_at(distance_mm: int) -> int:
    if distance_mm < 150_000:
        return 100
    if distance_mm < 300_000:
        return 110
    return 120 if distance_mm < 450_000 else 130


@lru_cache(maxsize=64)
def build_course(seed: int) -> Course:
    if not 0 <= seed <= 0xFFFFFFFF:
        raise ValueError("The seed must fit in 32 bits.")

    rows: list[Row] = []
    coins: list[Coin] = []
    distance = _FIRST_ROW_MM
    guide = _START_LANE
    consecutive = 0
    index = 0

    while distance < _COURSE_LENGTH_MM:
        random = _Random(seed, index)
        gap_ticks = _MIN_ROW_TICKS + random.next(_ROW_TICKS_SPREAD)
        next_guide = min(max(guide + random.next(3) - 1, 0), _LANES - 1)
        action = _guide_action(random.next(100), index, consecutive)
        consecutive = 0 if action is Hazard.NONE else consecutive + 1

        if index > 0:
            previous = distance
            distance += speed_at(distance) * gap_ticks
            coins += _coin_line(previous, distance, guide, next_guide, 4 + random.next(3))

        guide = next_guide
        hazards = tuple(
            action if lane == guide else _side_hazard(random.next(100)) for lane in range(_LANES)
        )
        rows.append(Row(distance, guide, hazards))
        if action is Hazard.LOW:
            coins.append(Coin(distance, guide, airborne=True))
        index += 1

    return Course(seed, tuple(rows), tuple(coins))


def replay(seed: int, trace: Sequence[tuple[int, int]]) -> RunResult:
    """Validates the structure of a trace and plays it from the first tick to the last."""
    commands = _validate(trace)
    run = _Run(build_course(seed))
    position = 0
    for tick in range(DURATION_TICKS):
        while position < len(commands) and commands[position][0] == tick:
            run.apply(commands[position][1])
            position += 1
        run.step()
    return RunResult(run.coins, run.distance_mm, run.cleared, run.hits, run.best_combo)


def _validate(trace: Sequence[tuple[int, int]]) -> list[tuple[int, Command]]:
    if len(trace) > MAX_TRACE_ENTRIES:
        raise TraceError("The trace has too many commands.")

    commands: list[tuple[int, Command]] = []
    for tick, kind in trace:
        if not 0 <= tick < DURATION_TICKS:
            raise TraceError("A command lies outside the run.")
        if commands and tick < commands[-1][0]:
            raise TraceError("Commands must be ordered by tick.")
        count = len(commands)
        if count >= MAX_COMMANDS_PER_TICK and commands[count - MAX_COMMANDS_PER_TICK][0] == tick:
            raise TraceError("Too many commands share one tick.")
        try:
            commands.append((tick, Command(kind)))
        except ValueError as error:
            raise TraceError("Unknown command.") from error
    return commands


def _guide_action(roll: int, index: int, consecutive: int) -> Hazard:
    if index < _INTRO_ROWS or consecutive >= _MAX_CONSECUTIVE_ACTIONS or roll < 45:
        return Hazard.NONE
    return Hazard.LOW if roll < 75 else Hazard.HIGH


def _side_hazard(roll: int) -> Hazard:
    if roll < 50:
        return Hazard.BLOCK
    if roll < 65:
        return Hazard.LOW
    return Hazard.HIGH if roll < 80 else Hazard.NONE


def _coin_line(start: int, end: int, from_lane: int, to_lane: int, count: int) -> list[Coin]:
    margin = speed_at(end) * _COIN_MARGIN_TICKS
    first = start + margin
    length = end - margin - first
    return [
        Coin(
            first + length * i // (count - 1),
            from_lane if i < count // 2 else to_lane,
            airborne=False,
        )
        for i in range(count)
    ]


def _mix(value: int, item: int) -> int:
    return ((value ^ (item & 0xFFFFFFFF)) * 1099511628211) & _MASK


@dataclass(slots=True)
class _Run:
    course: Course
    distance_mm: int = 0
    coins: int = 0
    cleared: int = 0
    hits: int = 0
    combo: int = 0
    best_combo: int = 0
    pacing: bool = False
    target_lane: int = _START_LANE
    previous_lane: int = _START_LANE
    lane_ticks: int = 0
    jump_ticks: int = 0
    slide_ticks: int = 0
    recovery_ticks: int = 0
    stumble_ticks: int = 0
    next_coin: int = 0
    next_row: int = 0
    row_hit: bool = field(default=False)

    @property
    def lane(self) -> int:
        return self.previous_lane if self.lane_ticks > _LANE_CHANGE_TICKS // 2 else self.target_lane

    def apply(self, command: Command) -> None:
        if command is Command.PACE_START:
            self.pacing = True
        elif command is Command.PACE_STOP:
            self.pacing = False
        elif command is Command.LEFT:
            self._change_lane(-1)
        elif command is Command.RIGHT:
            self._change_lane(1)
        elif not (self.stumble_ticks or self.jump_ticks or self.slide_ticks or self.recovery_ticks):
            if command is Command.JUMP:
                self.jump_ticks = _JUMP_TICKS
            else:
                self.slide_ticks = _SLIDE_TICKS

    def step(self) -> None:
        if self.pacing and not self.stumble_ticks:
            self.distance_mm += speed_at(self.distance_mm)
            self._collect_coins()
            self._resolve_row()
        self._tick_timers()

    def _change_lane(self, direction: int) -> None:
        lane = self.target_lane + direction
        if self.stumble_ticks or self.lane_ticks or not 0 <= lane < _LANES:
            return
        self.previous_lane = self.target_lane
        self.target_lane = lane
        self.lane_ticks = _LANE_CHANGE_TICKS

    def _collect_coins(self) -> None:
        coins = self.course.coins
        while self.next_coin < len(coins) and coins[self.next_coin].distance_mm <= self.distance_mm:
            coin = coins[self.next_coin]
            self.next_coin += 1
            if coin.lane == self.lane and coin.airborne == (self.jump_ticks > 0):
                self.coins += 1

    def _resolve_row(self) -> None:
        if self.next_row >= len(self.course.rows):
            return
        row = self.course.rows[self.next_row]

        if not self.row_hit and self._is_hit_by(row):
            self.row_hit = True
            self.hits += 1
            self.combo = 0
            self.stumble_ticks = _STUMBLE_TICKS

        if self.distance_mm <= row.distance_mm + _BLOCK_HALF_DEPTH_MM:
            return

        if not self.row_hit:
            self.cleared += 1
            self.combo += 1
            self.best_combo = max(self.best_combo, self.combo)
        self.row_hit = False
        self.next_row += 1

    def _is_hit_by(self, row: Row) -> bool:
        hazard = row.hazards[self.lane]
        half_depth = _BLOCK_HALF_DEPTH_MM if hazard is Hazard.BLOCK else _GATE_HALF_DEPTH_MM
        if abs(self.distance_mm - row.distance_mm) > half_depth:
            return False
        return (
            hazard is Hazard.BLOCK
            or (hazard is Hazard.LOW and not self.jump_ticks)
            or (hazard is Hazard.HIGH and not self.slide_ticks)
        )

    def _tick_timers(self) -> None:
        was_acting = self.jump_ticks or self.slide_ticks
        self.lane_ticks = max(0, self.lane_ticks - 1)
        self.stumble_ticks = max(0, self.stumble_ticks - 1)
        self.recovery_ticks = max(0, self.recovery_ticks - 1)
        self.jump_ticks = max(0, self.jump_ticks - 1)
        self.slide_ticks = max(0, self.slide_ticks - 1)
        if was_acting and not self.jump_ticks and not self.slide_ticks:
            self.recovery_ticks = _RECOVERY_TICKS
