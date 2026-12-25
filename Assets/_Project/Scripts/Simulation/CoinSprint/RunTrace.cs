using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace MoveRush.Simulation.CoinSprint
{
    /// <summary>
    /// The ordered commands of a run and nothing else: no totals, no landmarks, no video. It is
    /// the whole submission the server needs to recount the coins.
    /// </summary>
    public sealed class RunTrace
    {
        /// <summary>Most commands a trace may hold.</summary>
        public const int MaxEntries = 2000;

        /// <summary>Most commands that may share one tick.</summary>
        public const int MaxPerTick = 4;

        private readonly List<KeyValuePair<int, RunCommand>> entries = new List<KeyValuePair<int, RunCommand>>(256);

        /// <summary>Recorded commands with the tick they apply to.</summary>
        public IReadOnlyList<KeyValuePair<int, RunCommand>> Entries => entries;

        /// <summary>Appends a command if the trace limits allow it.</summary>
        /// <param name="tick">Tick the command applies to. Must not go backwards.</param>
        /// <param name="command">Command to record.</param>
        /// <returns>False when the command breaks a limit and must not be applied either.</returns>
        public bool TryAdd(int tick, RunCommand command)
        {
            int count = entries.Count;
            bool invalid = tick < 0 || tick >= CoinSprintRules.DurationTicks
                           || !Enum.IsDefined(typeof(RunCommand), command)
                           || count >= MaxEntries
                           || (count > 0 && tick < entries[count - 1].Key)
                           || (count >= MaxPerTick && entries[count - MaxPerTick].Key == tick);

            if (invalid)
            {
                return false;
            }

            entries.Add(new KeyValuePair<int, RunCommand>(tick, command));
            return true;
        }

        /// <summary>Runs the whole trace against a course.</summary>
        /// <param name="course">Layout to replay on.</param>
        /// <returns>The finished run.</returns>
        public CoinSprintRun Replay(CoinSprintCourse course)
        {
            CoinSprintRun run = new CoinSprintRun(course);
            int next = 0;

            while (!run.IsFinished)
            {
                while (next < entries.Count && entries[next].Key == run.Tick)
                {
                    run.Apply(entries[next++].Value);
                }

                run.Step();
            }

            return run;
        }

        /// <summary>Writes the trace as <c>tick:command</c> pairs.</summary>
        /// <returns>Compact text form.</returns>
        public string Encode()
        {
            StringBuilder builder = new StringBuilder(entries.Count * 7);
            foreach (KeyValuePair<int, RunCommand> entry in entries)
            {
                if (builder.Length > 0)
                {
                    builder.Append(',');
                }

                builder.Append(entry.Key.ToString(CultureInfo.InvariantCulture)).Append(':').Append((int)entry.Value);
            }

            return builder.ToString();
        }

        /// <summary>Reads the text form and checks it against the trace limits.</summary>
        /// <param name="text">Text from <see cref="Encode"/>, possibly damaged.</param>
        /// <param name="trace">The trace, or null.</param>
        /// <returns>False when the text is not a valid trace.</returns>
        public static bool TryDecode(string text, out RunTrace trace)
        {
            trace = new RunTrace();
            string[] parts = string.IsNullOrEmpty(text) ? Array.Empty<string>() : text.Split(',');
            foreach (string part in parts)
            {
                int colon = part.IndexOf(':');
                bool valid = colon > 0
                             && TryParse(part.Substring(0, colon), out int tick)
                             && TryParse(part.Substring(colon + 1), out int command)
                             && trace.TryAdd(tick, (RunCommand)command);
                if (!valid)
                {
                    trace = null;
                    return false;
                }
            }

            return true;
        }

        private static bool TryParse(string text, out int value)
        {
            return int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out value);
        }
    }
}
