using System;
using MoveRush.Motion;
using MoveRush.Motion.BlazePose;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    public class PoseTrackerTests
    {
        private static readonly CameraView View = new CameraView(1280, 720, 0, false);

        private readonly PoseFrame frame = new PoseFrame();

        [Test]
        public void SearchesUntilSomebodyIsThereAndThenFollows()
        {
            var tracker = new PoseTracker(View);
            (float[] boxes, float[] scores) = RecordedAnswer.Nobody;
            Assert.That(tracker.TakePlaces(boxes, scores), Is.False);
            Assert.That(tracker.IsSearching, Is.True);
            Assert.That(tracker.Area, Is.EqualTo(PictureArea.Whole(View)));

            (boxes, scores) = RecordedAnswer.Detection;
            Assert.That(tracker.TakePlaces(boxes, scores), Is.True);
            Assert.That(tracker.IsSearching, Is.False);
            PictureArea first = tracker.Area;
            Assert.That(first.CenterX, Is.EqualTo(560f).Within(30f));
            Assert.That(first.Size, Is.LessThan(900f), "Only the body, not the whole picture.");

            Assert.That(tracker.TakePoints(Centred(), 0.99f, frame), Is.True);
            Assert.That(tracker.IsSearching, Is.False);
            Assert.That(tracker.Area.CenterX, Is.EqualTo(first.CenterX).Within(1f), "The body did not move.");
            Assert.That(tracker.Area.Size, Is.EqualTo(first.Size).Within(1f));
            Assert.That(frame[BodyPoint.LeftHip].Confidence, Is.GreaterThan(0.9f));
        }

        [Test]
        public void AreaMovesWithTheBody()
        {
            PoseTracker tracker = Following();
            PictureArea first = tracker.Area;
            float[] points = Centred();
            Put(points, 33, 154f, 128f);
            Put(points, 34, 154f, 25.6f);
            tracker.TakePoints(points, 1f, frame);
            Assert.That(tracker.Area.CenterX, Is.EqualTo(first.CenterX + (first.Size * 26f / 256f)).Within(5f));
        }

        [TestCase(0.49f)]
        [TestCase(0f)]
        [TestCase(float.NaN)]
        public void SearchesAgainWhenThePlayerIsGone(float presence)
        {
            PoseTracker tracker = Following();
            frame[BodyPoint.LeftHip] = new PosePoint(7f, 7f, 7f);
            Assert.That(tracker.TakePoints(Centred(), presence, frame), Is.False);
            Assert.That(tracker.IsSearching, Is.True);
            Assert.That(tracker.Area, Is.EqualTo(PictureArea.Whole(View)));
            Assert.That(frame[BodyPoint.LeftHip].X, Is.EqualTo(7f), "Points of nobody must not be used.");
        }

        [Test]
        public void BrokenPointsAreNobody()
        {
            PoseTracker tracker = Following();
            float[] points = Centred();
            points[33 * PoseReader.PointValues] = float.NaN;
            Assert.That(tracker.TakePoints(points, 1f, frame), Is.False);
            Assert.That(tracker.IsSearching, Is.True);
        }

        [Test]
        public void AnswersOfTheWrongNetworkAreRefused()
        {
            var tracker = new PoseTracker(View);
            Assert.Throws<InvalidOperationException>(() => tracker.TakePoints(Centred(), 1f, frame));

            (float[] boxes, float[] scores) = RecordedAnswer.Detection;
            tracker.TakePlaces(boxes, scores);
            Assert.Throws<InvalidOperationException>(() => tracker.TakePlaces(boxes, scores));
            Assert.Throws<ArgumentException>(() => tracker.TakePoints(scores, 1f, frame));
        }

        private static PoseTracker Following()
        {
            var tracker = new PoseTracker(View);
            (float[] boxes, float[] scores) = RecordedAnswer.Detection;
            tracker.TakePlaces(boxes, scores);
            return tracker;
        }

        // The recorded body, moved so that it stands where the detector expects it.
        private static float[] Centred()
        {
            float[] points = RecordedAnswer.Points;
            Put(points, 33, 128f, 128f);
            Put(points, 34, 128f, 25.6f);
            return points;
        }

        private static void Put(float[] points, int point, float x, float y)
        {
            points[point * PoseReader.PointValues] = x;
            points[(point * PoseReader.PointValues) + 1] = y;
        }
    }
}
