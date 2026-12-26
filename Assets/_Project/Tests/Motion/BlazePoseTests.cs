using System;
using MoveRush.Motion;
using MoveRush.Motion.BlazePose;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    public class BlazePoseTests
    {
        private static readonly CameraView View = new CameraView(1280, 720, 0, false);

        [Test]
        public void WholePictureShowsThePlayerUpright([Values(0, 90, 180, 270)] int rotation)
        {
            var view = new CameraView(1280, 720, rotation, false);
            PictureArea area = PictureArea.Whole(view);
            PosePoint top = Seen(view, area.ToPicture(0.5f, 0.4f));
            PosePoint left = Seen(view, area.ToPicture(0.4f, 0.5f));

            Assert.That(top.Y, Is.GreaterThan(0.05f));
            Assert.That(top.X, Is.Zero.Within(1e-4f));
            Assert.That(left.X, Is.GreaterThan(0.05f), "The right hand is on the left of the picture.");
            Assert.That(left.Y, Is.Zero.Within(1e-4f));
        }

        [Test]
        public void WholePictureFitsIntoTheArea()
        {
            PictureArea area = PictureArea.Whole(View);
            Assert.That(area.ToPicture(0f, 0.5f), Is.EqualTo((0f, 360f)));
            Assert.That(area.ToPicture(1f, 0f).X, Is.EqualTo(1280f));
            Assert.That(area.ToPicture(1f, 0f).Y, Is.LessThan(0f));
        }

        [TestCase(0f, -100f)]
        [TestCase(100f, 0f)]
        [TestCase(-60f, 80f)]
        public void BodyStandsUprightInItsArea(float x, float y)
        {
            PictureArea area = PictureArea.Around((500f, 300f), (500f + x, 300f + y));
            (float topX, float topY) = area.ToPicture(0.5f, 0.1f);
            Assert.That(area.Size, Is.EqualTo(250f).Within(0.01f));
            Assert.That(topX, Is.EqualTo(500f + x).Within(0.01f));
            Assert.That(topY, Is.EqualTo(300f + y).Within(0.01f));
        }

        [Test]
        public void FindsTheDrawnPerson()
        {
            (float[] boxes, float[] scores) = RecordedAnswer.Detection;
            Assert.That(PersonFinder.TryFind(boxes, scores, PictureArea.Whole(View), out PictureArea body), Is.True);
            Assert.That(body.CenterX, Is.EqualTo(560f).Within(30f));
            Assert.That(body.CenterY, Is.EqualTo(360f).Within(30f));
            Assert.That(body.Size, Is.EqualTo(800f).Within(80f));
            Assert.That(body.Angle, Is.Zero.Within(0.1f));
        }

        [Test]
        public void EmptyRoomHasNobody()
        {
            (float[] boxes, float[] scores) = RecordedAnswer.Nobody;
            Assert.That(PersonFinder.TryFind(boxes, scores, PictureArea.Whole(View), out _), Is.False);
        }

        [TestCase(0)]
        [TestCase(PersonFinder.PlaceCount - 1)]
        public void ClosestPersonIsThePlayer(int place)
        {
            // Somebody half as tall in a corner, and the network is slightly surer about them.
            (float[] boxes, float[] scores) = RecordedAnswer.Detection;
            scores[place] = 4f;
            boxes[(place * PersonFinder.PlaceValues) + 7] = -30f;
            PersonFinder.TryFind(boxes, scores, PictureArea.Whole(View), out PictureArea body);
            Assert.That(body.CenterX, Is.EqualTo(560f).Within(30f));
        }

        [TestCase(float.NaN)]
        [TestCase(float.PositiveInfinity)]
        public void BrokenNumbersAreNobody(float broken)
        {
            (float[] boxes, float[] scores) = RecordedAnswer.Nobody;
            scores[3] = float.NaN;
            scores[4] = 5f;
            boxes[(4 * PersonFinder.PlaceValues) + 5] = broken;
            Assert.That(PersonFinder.TryFind(boxes, scores, PictureArea.Whole(View), out _), Is.False);
            Assert.Throws<ArgumentException>(() => PersonFinder.TryFind(scores, scores, PictureArea.Whole(View), out _));
        }

        [Test]
        public void SpeckIsNobody()
        {
            // Hips and head less than half a pixel apart.
            (float[] boxes, float[] scores) = RecordedAnswer.Nobody;
            scores[4] = 5f;
            int start = 4 * PersonFinder.PlaceValues;
            boxes[start + 4] = boxes[start + 5] = boxes[start + 6] = 0f;
            boxes[start + 7] = -0.05f;
            Assert.That(PersonFinder.TryFind(boxes, scores, PictureArea.Whole(View), out _), Is.False);
        }

        [Test]
        public void ReadsTheDrawnJoints()
        {
            var frame = new PoseFrame();
            PoseReader.Read(RecordedAnswer.Points, RecordedAnswer.Area, View, frame);

            // Drawn joints in upper body lengths from the middle of the hips.
            Expect(frame, BodyPoint.LeftShoulder, -0.36f, 1f);
            Expect(frame, BodyPoint.RightShoulder, 0.36f, 1f);
            Expect(frame, BodyPoint.LeftHip, -0.2f, 0f);
            Expect(frame, BodyPoint.RightHip, 0.2f, 0f);
            Expect(frame, BodyPoint.LeftKnee, -0.2f, -0.84f);
            Expect(frame, BodyPoint.RightKnee, 0.2f, -0.84f);
            Expect(frame, BodyPoint.LeftAnkle, -0.2f, -1.68f);
            Expect(frame, BodyPoint.RightAnkle, 0.2f, -1.68f);
            Expect(frame, BodyPoint.LeftWrist, -0.5f, -0.08f);
            Expect(frame, BodyPoint.RightWrist, 0.5f, -0.08f);
        }

        [Test]
        public void MirroredPictureSwapsTheNamesBack()
        {
            var plain = new PoseFrame();
            var mirrored = new PoseFrame();
            PoseReader.Read(RecordedAnswer.Points, RecordedAnswer.Area, View, plain);
            PoseReader.Read(RecordedAnswer.Points, RecordedAnswer.Area, new CameraView(1280, 720, 0, true), mirrored);

            // The same picture, but now the shoulder that looks like the left one is the right one.
            Assert.That(mirrored[BodyPoint.RightShoulder].X, Is.EqualTo(-plain[BodyPoint.LeftShoulder].X));
            Assert.That(mirrored[BodyPoint.RightShoulder].X, Is.GreaterThan(mirrored[BodyPoint.LeftShoulder].X));
            Assert.That(mirrored[BodyPoint.LeftAnkle].Y, Is.EqualTo(plain[BodyPoint.RightAnkle].Y));
            Assert.That(mirrored[BodyPoint.LeftWrist].Y, Is.EqualTo(plain[BodyPoint.RightWrist].Y));
        }

        [TestCase(3)]
        [TestCase(4)]
        public void ConfidenceIsTheLowerOfVisibleAndPresent(int value)
        {
            float[] points = RecordedAnswer.Points;
            points[(27 * PoseReader.PointValues) + value] = 0f;
            var frame = new PoseFrame();
            PoseReader.Read(points, RecordedAnswer.Area, View, frame);
            Assert.That(frame[BodyPoint.LeftAnkle].Confidence, Is.EqualTo(0.5f).Within(1e-5f));
            Assert.That(frame[BodyPoint.RightAnkle].Confidence, Is.GreaterThan(0.85f));
        }

        private static void Expect(PoseFrame frame, BodyPoint point, float right, float up)
        {
            const float Torso = 180f / 720f;
            float hipX = (640f - 560f) / 720f;
            Assert.That((frame[point].X - hipX) / Torso, Is.EqualTo(right).Within(0.2f), point + " sideways");
            Assert.That(frame[point].Y / Torso, Is.EqualTo(up).Within(0.2f), point + " height");
            Assert.That(frame[point].Confidence, Is.GreaterThan(0.85f), point + " confidence");
        }

        private static PosePoint Seen(in CameraView view, (float X, float Y) pixel) =>
            view.ToPlayer(pixel.X / view.Width, pixel.Y / view.Height, 1f);
    }
}
