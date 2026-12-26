using System.Linq;
using MoveRush.Simulation.Arcade;
using NUnit.Framework;

namespace MoveRush.Tests.Simulation
{
    /// <summary>Random numbers that a seed brings back.</summary>
    public sealed class LayoutRandomTests
    {
        [Test]
        public void SameSeedGivesTheSameNumbers()
        {
            float[] first = Shares(9, LayoutRandom.Coins);
            Assert.That(Shares(9, LayoutRandom.Coins), Is.EqualTo(first));
            Assert.That(Shares(10, LayoutRandom.Coins), Is.Not.EqualTo(first));
            Assert.That(Shares(9, LayoutRandom.Tiles), Is.Not.EqualTo(first));
        }

        [Test]
        public void NumbersStayBetweenTheirLimits()
        {
            var random = new LayoutRandom(1, LayoutRandom.Coins);
            float[] numbers = Enumerable.Range(0, 5000).Select(_ => random.Between(2f, 6f)).ToArray();
            Assert.That(numbers.Min(), Is.InRange(2f, 2.02f));
            Assert.That(numbers.Max(), Is.InRange(5.98f, 6f));
        }

        [Test]
        public void HeavierEntriesComeMoreOften()
        {
            var random = new LayoutRandom(1, LayoutRandom.Coins);
            float[] weights = { 1f, 0f, 3f, -2f };
            int[] picks = Enumerable.Range(0, 8000).Select(_ => random.Pick(weights)).ToArray();
            Assert.That(picks.Distinct(), Is.EquivalentTo(new[] { 0, 2 }));
            Assert.That(picks.Count(pick => pick == 2), Is.InRange(5800, 6200));
        }

        [Test]
        public void EntriesWithoutWeightLeaveTheFirst()
        {
            var random = new LayoutRandom(1, LayoutRandom.Coins);
            Assert.That(random.Pick(new[] { 0f, 0f }), Is.Zero);
            Assert.That(random.Pick(new float[0]), Is.EqualTo(-1));
        }

        private static float[] Shares(uint seed, int stream)
        {
            var random = new LayoutRandom(seed, stream);
            return Enumerable.Range(0, 20).Select(_ => random.Share()).ToArray();
        }
    }
}
