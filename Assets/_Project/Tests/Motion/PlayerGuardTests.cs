using System;
using MoveRush.Motion;
using MoveRush.Motion.BlazePose;
using NUnit.Framework;

namespace MoveRush.Tests.Motion
{
    public class PlayerGuardTests
    {
        private const double Picture = 1.0 / 30;
        private const float Torso = 0.23f * 800f;

        private static readonly PictureArea Player = new PictureArea(640f, 360f, 800f, 0f);

        private double now;

        [SetUp]
        public void StartTheClock() => now = 0;

        [Test]
        public void LooksAtBothSidesInTurnWithoutThePlayer([Values(0, 90, 180, 270)] int rotation)
        {
            var view = new CameraView(1280, 720, rotation, false);
            PictureArea whole = PictureArea.Whole(view);
            var body = new PictureArea(600f, 400f, 500f, whole.Angle);
            var guard = new PlayerGuard(view);
            guard.Follow(body, 0);

            float first = NearEdge(view, guard.Beside(body), body);
            guard.Look(null, body, 0);
            float second = NearEdge(view, guard.Beside(body), body);
            Assert.That(Math.Abs(first), Is.EqualTo(0.55f * 0.23f * 500f).Within(0.5f));
            Assert.That(second, Is.EqualTo(-first).Within(0.5f));
            Assert.That(guard.Beside(body).Size, Is.EqualTo(rotation % 180 == 0 ? 720f : 1280f));
        }

        [TestCase(1.3f, 1f, true)]
        [TestCase(-1.3f, 1f, true)]
        [TestCase(0.8f, 1.5f, true)]
        [TestCase(1.5f, 1.5f, false, Description = "Far enough")]
        [TestCase(1f, 0.8f, false, Description = "Behind the player")]
        [TestCase(0.6f, 1f, false, Description = "Arm or head of the player")]
        public void SomebodyInFrontCoversThePlayer(float distance, float size, bool covers)
        {
            PlayerGuard guard = Watching();
            LookAround(guard, Person(distance, size), 0.3);
            Assert.That(guard.IsCovered, Is.EqualTo(covers));
        }

        [Test]
        public void SingleSightingIsAMistake()
        {
            // Two looks, one of them on the side of the other person.
            PlayerGuard guard = Watching();
            LookAround(guard, Person(1f, 1f), 2 * Picture);
            Assert.That(guard.IsCovered, Is.False);
            LookAround(guard, null, 0.5);
            LookAround(guard, Person(1f, 1f), 2 * Picture);
            Assert.That(guard.IsCovered, Is.False, "The first sighting is too long ago.");
            LookAround(guard, Person(1f, 1f), 2 * Picture);
            Assert.That(guard.IsCovered, Is.True);
        }

        [Test]
        public void GoesOnSoonAfterTheOtherPersonLeft()
        {
            PlayerGuard guard = Watching();
            LookAround(guard, Person(1f, 1.2f), 0.3);
            double lastNear = now;
            while (guard.IsCovered && now < 9)
            {
                LookAround(guard, Person(-1.8f, 1.2f), Picture);
            }

            Assert.That(now - lastNear, Is.EqualTo(0.6).Within(0.1));
        }

        [Test]
        public void WaitsLongerForSomebodyWhoWasNotSeenLeaving()
        {
            PlayerGuard guard = Watching();
            LookAround(guard, Person(1f, 1.2f), 0.3);
            double lastNear = now;
            while (guard.IsCovered && now < 9)
            {
                LookAround(guard, null, Picture);
            }

            Assert.That(now - lastNear, Is.EqualTo(2.5).Within(0.1));
        }

        [Test]
        public void SomebodyWhoComesBackIsWaitedForAgain()
        {
            PlayerGuard guard = Watching();
            LookAround(guard, Person(1f, 1.2f), 0.3);
            LookAround(guard, Person(1.8f, 1.2f), 0.1);
            LookAround(guard, Person(1f, 1.2f), 0.1);
            double lastNear = now;
            while (guard.IsCovered && now < 9)
            {
                LookAround(guard, null, Picture);
            }

            Assert.That(now - lastNear, Is.EqualTo(2.5).Within(0.1));
        }

        [Test]
        public void PersonAtThePlaceIsThePlayerAgain()
        {
            PlayerGuard guard = Watching();
            PictureArea walker = Person(1.8f, 1f);
            for (int i = 0; i < 8; i++)
            {
                guard.Follow(walker, now);
                LookAround(guard, Person(0.1f, 1f), Picture, walker);
            }

            Assert.That(guard.IsCovered, Is.True);
            Assert.That(guard.Place.CenterX, Is.EqualTo(640f).Within(1f));
        }

        [Test]
        public void PersonAwayFromThePlaceDoesNotStopAPlayerWhoMoved()
        {
            PlayerGuard guard = Watching();
            PictureArea moved = Person(1.8f, 1f);
            for (int i = 0; i < 15; i++)
            {
                guard.Follow(moved, now);
                LookAround(guard, Person(-1f, 1f), Picture, moved);
            }

            Assert.That(guard.IsCovered, Is.False);
        }

        [Test]
        public void SmallerPersonBehindTheEmptyPlaceIsNotThePlayer()
        {
            PlayerGuard guard = Watching();
            PictureArea moved = Person(1.8f, 1f);
            for (int i = 0; i < 15; i++)
            {
                guard.Follow(moved, now);
                LookAround(guard, Person(0f, 0.7f), Picture, moved);
            }

            Assert.That(guard.IsCovered, Is.False);
        }

        [Test]
        public void PlayerWhoGoesSomewhereElseTakesThePlaceAlong()
        {
            PlayerGuard guard = Watching();
            PictureArea moved = Person(1.8f, 1f);
            FollowFor(guard, 1.9, _ => moved);
            Assert.That(guard.Place.CenterX, Is.EqualTo(640f).Within(1f));
            FollowFor(guard, 0.3, _ => moved);
            Assert.That(guard.Place, Is.EqualTo(moved));
        }

        [Test]
        public void PlaceFollowsWanderingButNotWalking()
        {
            PlayerGuard guard = Watching();
            FollowFor(guard, 20, time => Person((float)time * 0.05f, 1f));
            Assert.That(guard.Place.CenterX, Is.EqualTo(Person(0.8f, 1f).CenterX).Within(0.1f * Torso));

            float before = guard.Place.CenterX;
            FollowFor(guard, 1, time => Person(1f + (float)time, 1f));
            Assert.That(guard.Place.CenterX, Is.EqualTo(before).Within(0.2f * Torso));
        }

        [TestCase(30)]
        [TestCase(15)]
        [TestCase(10)]
        public void PointsThatJumpToSomebodyLargerAreNotThePlayer(int rate)
        {
            PlayerGuard guard = Watching();
            Assert.That(guard.Follow(Person(0.35f, 1.12f), 1.0 / rate), Is.False);
            Assert.That(guard.IsCovered, Is.True);
            Assert.That(guard.Place, Is.EqualTo(Player));

            now = 1.0 / rate;
            while (guard.IsCovered && now < 9)
            {
                LookAround(guard, null, Picture);
            }

            Assert.That(now, Is.EqualTo(2.5).Within(0.15));
        }

        [Test]
        public void SomebodySeenEarlierDoesNotShortenTheWait()
        {
            PlayerGuard guard = Watching();
            LookAround(guard, Person(2f, 1f), 0.2);
            guard.Follow(Player, now);
            Assert.That(guard.Follow(Person(0.35f, 1.12f), now + Picture), Is.False);
            LookAround(guard, null, 2);
            Assert.That(guard.IsCovered, Is.True);
        }

        [TestCase(30, 0.35f, 1.03f, Description = "Jump aside")]
        [TestCase(10, 0.8f, 1.065f, Description = "Jump aside, seen by a slow camera")]
        [TestCase(30, 0.1f, 1.06f, Description = "Rising from a crouch")]
        [TestCase(30, 0.35f, 0.9f, Description = "Leaning")]
        public void StrongMovementsAreStillThePlayer(int rate, float aside, float size)
        {
            PlayerGuard guard = Watching();
            Assert.That(guard.Follow(Person(aside, size), 1.0 / rate), Is.True);
            Assert.That(guard.IsCovered, Is.False);
        }

        [Test]
        public void PlayerWhoWasLostMayComeBackLarger()
        {
            PlayerGuard guard = Watching();
            Assert.That(guard.Follow(Person(0.5f, 1.2f), 0.6), Is.True);
        }

        [Test]
        public void ForgettingThePlayerEndsTheWait()
        {
            PlayerGuard guard = Watching();
            LookAround(guard, Person(1f, 1.2f), 0.3);
            guard.Forget();
            Assert.That(guard.IsCovered, Is.False);
            guard.Follow(Person(2f, 0.5f), now);
            Assert.That(guard.Place, Is.EqualTo(Person(2f, 0.5f)));
        }

        private static PlayerGuard Watching()
        {
            var guard = new PlayerGuard(new CameraView(1280, 720, 0, false));
            guard.Follow(Player, 0);
            return guard;
        }

        private static PictureArea Person(float distance, float size) =>
            new PictureArea(640f + (distance * Torso), 360f, 800f * size, 0f);

        // Shows the same person to every look on their side, as the detector would.
        private void LookAround(PlayerGuard guard, PictureArea? person, double seconds, PictureArea? followed = null)
        {
            PictureArea body = followed ?? Player;
            for (double end = now + seconds; now < end - 1e-9; now += Picture)
            {
                bool onThisSide = person is PictureArea other
                    && (guard.Beside(body).CenterX > body.CenterX) == (other.CenterX > body.CenterX);
                guard.Look(onThisSide ? person : null, body, now);
            }
        }

        private void FollowFor(PlayerGuard guard, double seconds, Func<double, PictureArea> body)
        {
            double start = now;
            for (; now < start + seconds; now += Picture)
            {
                guard.Follow(body(now - start), now);
            }
        }

        // Sideways distance in pixels from the body to the closer edge of the area, as the player sees it.
        private static float NearEdge(in CameraView view, in PictureArea area, in PictureArea body)
        {
            float left = Across(view, area.ToPicture(0f, 0.5f), body);
            float right = Across(view, area.ToPicture(1f, 0.5f), body);
            return Math.Abs(left) < Math.Abs(right) ? left : right;
        }

        private static float Across(in CameraView view, (float X, float Y) point, in PictureArea body)
        {
            float height = view.ClockwiseRotation % 180 == 0 ? view.Height : view.Width;
            float to = view.ToPlayer(point.X / view.Width, point.Y / view.Height, 1f).X;
            return (to - view.ToPlayer(body.CenterX / view.Width, body.CenterY / view.Height, 1f).X) * height;
        }
    }
}
