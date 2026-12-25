using System;
using System.Collections.Generic;
using System.Linq;
using MoveRush.Network;
using NUnit.Framework;

namespace MoveRush.Tests.Network
{
    /// <summary>Pauses that grow, end, and differ between games.</summary>
    public sealed class BackoffTests
    {
        [TestCase(null, 6.0, 8.0)]
        [TestCase(30.0, 30.0, 37.5)]
        public void GamesDoNotComeBackTogether(double? wanted, double least, double most)
        {
            TimeSpan? wait = wanted.HasValue ? TimeSpan.FromSeconds(wanted.Value) : (TimeSpan?)null;
            List<double> pauses = Enumerable.Range(0, 200)
                .Select(seed => new Backoff(new Random(seed)).Next(3, 2, 60, wait).TotalSeconds).ToList();
            Assert.That(pauses, Is.All.InRange(least, most));
            Assert.That(pauses.Max() - pauses.Min(), Is.GreaterThan((most - least) * 0.8));
        }

        [Test]
        public void ManyFailuresDoNotOverflow()
        {
            TimeSpan pause = new Backoff(new Random(1)).Next(int.MaxValue, 2, 60);
            Assert.That(pause.TotalSeconds, Is.InRange(45, 60));
        }
    }
}
