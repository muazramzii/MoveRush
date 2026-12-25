using System;

namespace MoveRush.Motion.BlazePose
{
    /// <summary>
    /// Keeps the game with one person. The network for the body points jumps to somebody who walks
    /// past in front of the player, so the detector looks beside the player in every picture. In the
    /// whole picture it often overlooks one of two people, beside the player only somebody very close
    /// to the camera. Nobody is recognised: the player is whoever stays at the player's place.
    /// </summary>
    public sealed class PlayerGuard
    {
        // Upper body of a person as a share of the area around them. Lengths below are in upper bodies.
        private const float Torso = 0.23f;

        // The looks start this far beside the hips, so that they do not show the player.
        private const float Edge = 0.55f;

        // The points jump at a distance of about 0.9. Between two looks people walk up to 0.35.
        private const float Near = 1.4f;

        // Closer than this it is an arm or the head of a leaning player.
        private const float Own = 0.7f;

        // Whoever looks smaller than this share of the player is behind them and harmless.
        private const float LeastSize = 0.85f;

        // How far from their place a player may be found.
        private const float AtPlace = 0.5f;
        private const float Away = 1f;

        // Nobody appears out of nothing, so a single sighting is a mistake of the detector. Each side
        // is looked at in every second picture, which takes at least 5 pictures a second.
        private const double SightingMemory = 0.4;

        // Long enough that the game takes the player for lost and starts again with a countdown.
        private const double Quiet = 0.6;

        // For somebody who disappeared in front of the player and was not seen leaving.
        private const double Patience = 2.5;

        // The detector overlooks somebody so close that they do not fit into the picture. The points
        // then jump aside and the body grows at once. A player who jumps aside grows less than this.
        private const float Leap = 0.2f;
        private const double Growth = 0.02;
        private const double GrowthPerSecond = 0.7;

        // The place follows slow wandering, but not a person who walks.
        private const double PlaceTime = 4.0;
        private const double MovedAfter = 2.0;

        private readonly CameraView view;
        private readonly float upright;
        private readonly double[] lastSeen = new double[2];
        private int side;
        private double lastNear;
        private bool leftAgain;
        private PictureArea last;
        private double lastFollowed;
        private double awaySince;

        /// <summary>Starts without a player.</summary>
        /// <param name="view">How the camera delivers its picture.</param>
        public PlayerGuard(CameraView view)
        {
            this.view = view;
            upright = PictureArea.Whole(view).Angle;
            Forget();
        }

        /// <summary>True while the points cannot be trusted, because somebody is in the way.</summary>
        public bool IsCovered { get; private set; }

        /// <summary>Area around the player at their usual place.</summary>
        public PictureArea Place { get; private set; }

        /// <summary>Forgets the player, for example because another one will be measured.</summary>
        public void Forget()
        {
            Place = default;
            IsCovered = false;
            lastFollowed = double.NaN;
            awaySince = double.NaN;
            lastSeen[0] = lastSeen[1] = double.NegativeInfinity;
        }

        /// <summary>The part of the picture beside a body that the detector has to look at now.</summary>
        /// <param name="body">Area around the body.</param>
        public PictureArea Beside(in PictureArea body)
        {
            bool turned = view.ClockwiseRotation % 180 != 0;
            float size = turned ? view.Width : view.Height;
            float across = (side == 0 ? -1f : 1f) * ((Edge * Torso * body.Size) + (size / 2f));

            // Along the picture's own middle line, so that all of a tall person fits in.
            PictureArea whole = PictureArea.Whole(view);
            float middle = Across(body, whole);
            float cos = (float)Math.Cos(upright);
            float sin = (float)Math.Sin(upright);
            return new PictureArea(
                whole.CenterX + ((middle + across) * cos),
                whole.CenterY + ((middle + across) * sin),
                size,
                upright);
        }

        /// <summary>Takes the result of the look that <see cref="Beside"/> asked for.</summary>
        /// <param name="other">Area around the person who was seen, or null.</param>
        /// <param name="body">Area around the body that is followed.</param>
        /// <param name="time">Time of the picture.</param>
        public void Look(PictureArea? other, in PictureArea body, double time)
        {
            int looked = side;
            side = 1 - side;
            if (other is PictureArea person && person.Size >= LeastSize * Place.Size)
            {
                bool known = time - lastSeen[looked] <= SightingMemory;
                lastSeen[looked] = time;
                float distance = Math.Abs(Across(person, body)) / (Torso * Place.Size);
                bool swapped = Distance(person) < AtPlace && Distance(body) > Away;
                if (known && ((distance > Own && distance < Near) || swapped))
                {
                    IsCovered = true;
                    leftAgain = false;
                    lastNear = time;
                    return;
                }

                leftAgain |= distance >= Near;
            }

            IsCovered = IsCovered && time - lastNear < (leftAgain ? Quiet : Patience);
        }

        /// <summary>Takes the area around the body after each pose.</summary>
        /// <param name="body">Area around the body that is followed.</param>
        /// <param name="time">Time of the picture.</param>
        /// <returns>False when the points have just jumped to somebody else.</returns>
        public bool Follow(in PictureArea body, double time)
        {
            double seconds = time - lastFollowed;
            PictureArea before = last;
            last = body;
            lastFollowed = time;
            if (Place.Size <= 0f)
            {
                Place = body;
                return true;
            }

            if (Math.Abs(Across(body, before)) >= Leap * Torso * before.Size
                && body.Size >= before.Size * (1.0 + Growth + (GrowthPerSecond * seconds)))
            {
                IsCovered = true;
                leftAgain = false;
                lastNear = time;
                return false;
            }

            Settle(body, time, seconds);
            return true;
        }

        private void Settle(in PictureArea body, double time, double seconds)
        {
            if (Distance(body) <= Away)
            {
                awaySince = double.NaN;
                float share = seconds > 0.0 ? (float)Math.Min(1.0, seconds / PlaceTime) : 0f;
                Place = new PictureArea(
                    Place.CenterX + (share * (body.CenterX - Place.CenterX)),
                    Place.CenterY + (share * (body.CenterY - Place.CenterY)),
                    Place.Size + (share * (body.Size - Place.Size)),
                    upright);
                return;
            }

            // With nobody at the old place it was the player who went somewhere else.
            awaySince = double.IsNaN(awaySince) ? time : awaySince;
            if (time - awaySince >= MovedAfter)
            {
                Place = body;
                awaySince = double.NaN;
            }
        }

        private float Distance(in PictureArea body) => Math.Abs(Across(body, Place)) / (Torso * Place.Size);

        // Sideways distance as the player sees it, also when the camera stands on its side.
        private float Across(in PictureArea body, in PictureArea from) =>
            ((body.CenterX - from.CenterX) * (float)Math.Cos(upright))
            + ((body.CenterY - from.CenterY) * (float)Math.Sin(upright));
    }
}
