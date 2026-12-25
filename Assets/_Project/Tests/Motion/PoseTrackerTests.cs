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
            Assert.That(tracker.TakePlaces(boxes, scores, 0), Is.False);
            Assert.That(tracker.IsSearching, Is.True);
            Assert.That(tracker.Area, Is.EqualTo(PictureArea.Whole(View)));

            (boxes, scores) = RecordedAnswer.Detection;
            Assert.That(tracker.TakePlaces(boxes, scores, 0), Is.True);
            Assert.That(tracker.IsSearching, Is.False);
            PictureArea first = tracker.Area;
            Assert.That(first.CenterX, Is.EqualTo(560f).Within(30f));
            Assert.That(first.Size, Is.LessThan(900f), "Only the body, not the whole picture.");

            Assert.That(tracker.TakePoints(Centred(), 0.99f, 0.5, frame), Is.True);
            Assert.That(frame.Time, Is.EqualTo(0.5));
            Assert.That(tracker.IsSearching, Is.True, "First a look beside the player.");
            Assert.That(tracker.Area.Size, Is.EqualTo(720f));
            Assert.That(LookBeside(tracker, 0.53), Is.True);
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
            tracker.TakePoints(points, 1f, 0, frame);
            LookBeside(tracker, 0.03);
            Assert.That(tracker.Area.CenterX, Is.EqualTo(first.CenterX + (first.Size * 26f / 256f)).Within(5f));
        }

        [TestCase(0.49f)]
        [TestCase(0f)]
        [TestCase(float.NaN)]
        public void SearchesAgainWhenThePlayerIsGone(float presence)
        {
            PoseTracker tracker = Following();
            frame[BodyPoint.LeftHip] = new PosePoint(7f, 7f, 7f);
            Assert.That(tracker.TakePoints(Centred(), presence, 0, frame), Is.False);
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
            Assert.That(tracker.TakePoints(points, 1f, 0, frame), Is.False);
            Assert.That(tracker.IsSearching, Is.True);
        }

        [Test]
        public void AnswersOfTheWrongNetworkAreRefused()
        {
            var tracker = new PoseTracker(View);
            Assert.Throws<InvalidOperationException>(() => tracker.TakePoints(Centred(), 1f, 0, frame));

            (float[] boxes, float[] scores) = RecordedAnswer.Detection;
            tracker.TakePlaces(boxes, scores, 0);
            Assert.Throws<InvalidOperationException>(() => tracker.TakePlaces(boxes, scores, 0));
            Assert.Throws<ArgumentException>(() => tracker.TakePoints(scores, 1f, 0, frame));
        }

        [Test]
        public void SomebodyInFrontStopsThePosesUntilTheyLeft()
        {
            PoseTracker tracker = Following();
            PictureArea player = tracker.Area;
            var walker = new PictureArea(player.CenterX + 180f, player.CenterY, player.Size * 1.2f, 0f);
            double start = Play(tracker, 0, 0.3, walker, poses: false);
            Assert.That(tracker.IsCovered, Is.True);
            Assert.That(Play(tracker, start, 0.5, null, poses: false), Is.EqualTo(start + 0.5).Within(0.05));

            var gone = new PictureArea(player.CenterX - 400f, player.CenterY, player.Size * 1.2f, 0f);
            for (double time = start + 0.5; tracker.IsCovered && time < 9; time += 0.03)
            {
                LookBeside(tracker, time, gone);
            }

            Assert.That(tracker.IsCovered, Is.False);
            Assert.That(tracker.IsSearching, Is.False, "The player is looked at in the same picture.");
            Assert.That(tracker.Area.CenterX, Is.EqualTo(player.CenterX).Within(5f));
        }

        [Test]
        public void SomebodyElseIsLeftWhenThePlayerIsBackAtTheirPlace()
        {
            PoseTracker tracker = Following();
            PictureArea player = tracker.Area;
            tracker.TakePoints(Centred(), 1f, 0, frame);
            LookBeside(tracker, 0.03);
            tracker.TakePoints(Centred(), 0f, 0.03, frame);

            var other = new PictureArea(player.CenterX + 500f, player.CenterY, player.Size * 1.1f, 0f);
            (float[] boxes, float[] scores) = DetectorAnswer.With(tracker.Area, other);
            Assert.That(tracker.TakePlaces(boxes, scores, 0.06), Is.True);
            Assert.That(tracker.Area.CenterX, Is.EqualTo(other.CenterX).Within(1f));
            Play(tracker, 0.06, 0.4, player, poses: null);
            Assert.That(tracker.IsCovered, Is.True);
            for (double time = 0.5; tracker.IsCovered && time < 9; time += 0.03)
            {
                LookBeside(tracker, time);
            }

            Assert.That(tracker.Area.CenterX, Is.EqualTo(player.CenterX).Within(5f));
        }

        [Test]
        public void PoseOfSomebodyLargerWhoTookOverIsNotReported()
        {
            PoseTracker tracker = Following();
            PictureArea player = tracker.Area;
            tracker.TakePoints(Centred(), 1f, 0, frame);
            LookBeside(tracker, 0.03);
            float[] points = Centred();
            Put(points, 33, 149f, 128f);
            Put(points, 34, 149f, 13f);
            frame[BodyPoint.LeftHip] = new PosePoint(7f, 7f, 7f);
            Assert.That(tracker.TakePoints(points, 1f, 0.03, frame), Is.False);
            Assert.That(frame[BodyPoint.LeftHip].X, Is.EqualTo(7f), "Points of somebody else must not be used.");
            Assert.That(tracker.IsCovered, Is.True);
            Assert.That(tracker.IsSearching, Is.True);
            for (double time = 0.06; tracker.IsCovered && time < 9; time += 0.03)
            {
                LookBeside(tracker, time);
            }

            Assert.That(tracker.Area.CenterX, Is.EqualTo(player.CenterX).Within(1f));
            Assert.That(tracker.Area.Size, Is.EqualTo(player.Size).Within(1f));
        }

        [Test]
        public void ResetForgetsWhoWasInTheWay()
        {
            PoseTracker tracker = Following();
            PictureArea player = tracker.Area;
            Play(tracker, 0, 0.3, new PictureArea(player.CenterX + 180f, player.CenterY, player.Size, 0f), poses: false);
            tracker.Reset();
            Assert.That(tracker.IsCovered, Is.False);
            Assert.That(tracker.Area, Is.EqualTo(PictureArea.Whole(View)));
        }

        // Runs the networks for some time. Returns the time of the next picture.
        private double Play(PoseTracker tracker, double start, double seconds, PictureArea? other, bool? poses)
        {
            double time = start;
            for (; time < start + seconds; time += 0.03)
            {
                bool found = !tracker.IsSearching || LookBeside(tracker, time, other);
                if (found)
                {
                    tracker.TakePoints(Centred(), 1f, time, frame);
                }

                if (poses != null && time > start + 0.15)
                {
                    Assert.That(found, Is.EqualTo(poses), $"at {time:0.00}");
                }
            }

            return time;
        }

        // The detector sees the other person only when they are inside of its area.
        private static bool LookBeside(PoseTracker tracker, double time, PictureArea? other = null)
        {
            bool inside = other is PictureArea person
                && Math.Abs(person.CenterX - tracker.Area.CenterX) < tracker.Area.Size / 2f;
            (float[] boxes, float[] scores) = inside
                ? DetectorAnswer.With(tracker.Area, other.Value)
                : RecordedAnswer.Nobody;
            return tracker.TakePlaces(boxes, scores, time);
        }

        private static PoseTracker Following()
        {
            var tracker = new PoseTracker(View);
            (float[] boxes, float[] scores) = RecordedAnswer.Detection;
            tracker.TakePlaces(boxes, scores, 0);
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
