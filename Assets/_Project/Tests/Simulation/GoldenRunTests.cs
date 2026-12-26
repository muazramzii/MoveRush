using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Runtime.CompilerServices;
using MoveRush.Simulation.CoinSprint;
using NUnit.Framework;

namespace MoveRush.Tests.Simulation
{
    /// <summary>
    /// Compares against runs stored on disk. The server suite reads the same file, so a change in
    /// either implementation fails on the side that moved.
    /// </summary>
    public class GoldenRunTests
    {
        private static string Header => "# Coin Sprint ruleset " + CoinSprintRules.Version;

        [Test]
        public void StoredRuns_AreReproducedExactly()
        {
            int checkedRuns = 0;
            string[] stored = File.ReadAllLines(FixturePath());
            Assert.AreEqual(Header, stored[0], "A new ruleset version needs new stored runs.");

            foreach (string line in stored)
            {
                if (line.Length == 0 || line[0] == '#')
                {
                    continue;
                }

                string[] parts = line.Split('|');
                uint seed = uint.Parse(parts[0], CultureInfo.InvariantCulture);
                Assert.AreEqual(line, Describe(seed, Decode(parts[parts.Length - 1])), $"Seed {seed}");
                checkedRuns++;
            }

            Assert.GreaterOrEqual(checkedRuns, 40);
        }

        /// <summary>Rewrites the file. Only run it by hand, together with a new ruleset version.</summary>
        [Test]
        [Explicit("Overwrites the stored runs.")]
        public void WriteStoredRuns()
        {
            List<string> lines = new List<string>
            {
                Header,
                "# seed|course digest|coins|distance mm|cleared|crashed|ticks|trace"
            };

            for (uint seed = 0; seed < 10; seed++)
            {
                uint wide = seed * 429_496_729u;
                CoursePilot.Guided(new CoinSprintCourse(wide), out RunTrace trace);
                lines.Add(Describe(wide, trace));
            }

            for (int seed = 0; seed < 20; seed++)
            {
                uint course = (uint)(seed * 7919);
                CoursePilot.Careless(new CoinSprintCourse(course), seed, out RunTrace trace);
                lines.Add(Describe(course, trace));
            }

            for (int seed = 0; seed < 10; seed++)
            {
                uint course = (uint)(seed * 104_729);
                lines.Add(Describe(course, CoursePilot.Random(new CoinSprintCourse(course), seed)));
            }

            File.WriteAllText(FixturePath(), string.Join("\n", lines) + "\n");
        }

        private static string Describe(uint seed, RunTrace trace)
        {
            CoinSprintCourse course = new CoinSprintCourse(seed);
            CoinSprintRun run = trace.Replay(course);
            return string.Join("|", seed, course.ComputeDigest(), run.Coins, run.DistanceMm,
                run.Cleared, run.IsCrashed ? 1 : 0, run.Tick, trace.Encode());
        }

        private static RunTrace Decode(string text)
        {
            RunTrace trace = new RunTrace();
            foreach (string pair in text.Split(','))
            {
                string[] halves = pair.Split(':');
                Assert.IsTrue(trace.TryAdd(
                    int.Parse(halves[0], CultureInfo.InvariantCulture),
                    (RunCommand)int.Parse(halves[1], CultureInfo.InvariantCulture)));
            }

            return trace;
        }

        private static string FixturePath([CallerFilePath] string source = "")
        {
            return Path.Combine(Path.GetDirectoryName(source) ?? ".", "Fixtures", $"coin_sprint_v{CoinSprintRules.Version}.txt");
        }
    }
}
