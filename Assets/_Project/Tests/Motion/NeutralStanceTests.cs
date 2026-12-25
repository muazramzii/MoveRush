using System;
using MoveRush.Motion;
using MoveRush.Motion.Detection;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    /// <summary>Who counts as standing neutral, and where the new middle is.</summary>
    public sealed class NeutralStanceTests
    {
        [Test]
        public void StandingStillIsRecognisedQuickly()
        {
            var stance = new NeutralStance(new MotionSettings());
            Assert.That(TimeUntilFound(stance, _ => Body(side: 0.3f)), Is.EqualTo(0.4).Within(0.05));
            Assert.That(stance.Side, Is.EqualTo(0.3f).Within(0.001f));
        }

        /// <summary>The average ends at the outermost point of the swing, which is not the middle.</summary>
        [Test]
        public void JoggingPlayerStandsInTheMiddleOfTheSwing()
        {
            var stance = new NeutralStance(new MotionSettings());
            double found = TimeUntilFound(
                stance, time => Body(0.2f + (0.15f * Wave(time * 2.25)), rise: 0.15f * Math.Abs(Wave(time * 2.25))));
            Assert.That(found, Is.EqualTo(1).Within(0.05));
            Assert.That(stance.Side, Is.EqualTo(0.2f).Within(0.06f));
        }

        [Test]
        public void WalkingThroughThePictureIsNotNeutral()
        {
            var stance = new NeutralStance(new MotionSettings());
            Assert.That(TimeUntilFound(stance, time => Body((float)(time * 0.6) - 0.6f), 2), Is.NaN);
        }

        /// <summary>On average these players stand upright, but no single pose is close to it.</summary>
        [Test]
        public void BigMovementsDoNotAverageOut()
        {
            var settings = new MotionSettings();
            Assert.That(
                TimeUntilFound(new NeutralStance(settings), time => Body(lean: 0.6f * Wave(time * 2))), Is.NaN);
            Assert.That(
                TimeUntilFound(new NeutralStance(settings), time => Body(rise: 0.5f * Wave(time * 2))), Is.NaN);
        }

        private static double TimeUntilFound(NeutralStance stance, Func<double, BodySignals> pose, double limit = 4)
        {
            for (int i = 0; i / 30.0 < limit; i++)
            {
                if (stance.Add(pose(i / 30.0), 0f, i / 30.0))
                {
                    return i / 30.0;
                }
            }

            return double.NaN;
        }

        private static float Wave(double turns) => (float)Math.Sin(turns * 2 * Math.PI);

        private static BodySignals Body(float side = 0f, float lean = 0f, float rise = 0f) =>
            new BodySignals(side, lean, rise, rise, 0f, 0f);
    }
}
