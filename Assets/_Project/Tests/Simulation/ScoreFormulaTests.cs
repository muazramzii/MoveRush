using MoveRush.Simulation;
using NUnit.Framework;

namespace MoveRush.Tests.Simulation
{
    /// <summary>Pins the score arithmetic the client and the server both have to reproduce.</summary>
    public class ScoreFormulaTests
    {
        /// <summary>The worked example from the product brief.</summary>
        [Test]
        public void Calculate_MatchesTheReferenceExample()
        {
            Assert.AreEqual(10700, ScoreFormula.Calculate(412, 2840d, 18));
        }

        [Test]
        [TestCase(10.0d, 20)]
        [TestCase(10.9d, 20)]
        [TestCase(11.0d, 22)]
        [TestCase(-5.0d, 0)]
        [TestCase(double.NaN, 0)]
        public void Calculate_FloorsDistanceAndRejectsNonsense(double distance, int expected)
        {
            Assert.AreEqual(expected, ScoreFormula.Calculate(0, distance, 0));
        }

        /// <summary>A wrapped total would turn an extreme run into a negative score.</summary>
        [Test]
        public void Calculate_SaturatesInsteadOfWrapping()
        {
            Assert.AreEqual(int.MaxValue, ScoreFormula.Calculate(int.MaxValue, double.MaxValue, int.MaxValue));
        }
    }
}
