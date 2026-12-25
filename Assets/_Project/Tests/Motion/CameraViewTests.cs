using System;
using MoveRush.Motion;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    public class CameraViewTests
    {
        [Test]
        public void RightHandIsOnTheLeftOfANormalPicture()
        {
            PosePoint point = new CameraView(1280, 720, 0, false).ToPlayer(0.25f, 0.25f, 0.7f);
            Assert.That(point.X, Is.EqualTo(0.25f * 1280 / 720).Within(1e-5f));
            Assert.That(point.Y, Is.EqualTo(0.25f).Within(1e-5f));
            Assert.That(point.Confidence, Is.EqualTo(0.7f));
        }

        [Test]
        public void MirroredPictureSwapsOnlyTheSides()
        {
            PosePoint point = new CameraView(1280, 720, 0, true).ToPlayer(0.25f, 0.25f, 1f);
            Assert.That(point.X, Is.LessThan(0f));
            Assert.That(point.Y, Is.GreaterThan(0f));
        }

        [TestCase(0, 0.5f, 0f)]
        [TestCase(90, 0f, 0.5f)]
        [TestCase(180, 0.5f, 1f)]
        [TestCase(270, 1f, 0.5f)]
        public void HeadIsUpForEveryRotation(int rotation, float u, float v)
        {
            PosePoint head = new CameraView(640, 480, rotation, false).ToPlayer(u, v, 1f);
            Assert.That(head.X, Is.Zero.Within(1e-5f));
            Assert.That(head.Y, Is.EqualTo(0.5f).Within(1e-5f));
        }

        [Test]
        public void ImpossibleCamerasAreRefused()
        {
            Assert.Throws<ArgumentOutOfRangeException>(() => new CameraView(0, 480, 0, false));
            Assert.Throws<ArgumentOutOfRangeException>(() => new CameraView(640, 480, 45, false));
        }
    }
}
