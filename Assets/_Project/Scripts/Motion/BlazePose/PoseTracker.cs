using System;

namespace MoveRush.Motion.BlazePose
{
    /// <summary>
    /// Decides which network looks at which part of the picture. The detector searches the whole
    /// picture until somebody is found. After that the second network follows this body, and the
    /// detector looks for other people beside it. Whoever runs the networks may do so at any speed:
    /// this class only says what comes next and takes the answers.
    /// </summary>
    public sealed class PoseTracker
    {
        private const float LeastPresence = 0.5f;

        private readonly CameraView view;
        private readonly PlayerGuard guard;
        private PictureArea body;
        private bool isFollowing;

        /// <summary>Starts with a search.</summary>
        /// <param name="view">How the camera delivers its picture.</param>
        public PoseTracker(CameraView view)
        {
            this.view = view;
            guard = new PlayerGuard(view);
            Reset();
        }

        /// <summary>True when the detector is next, false when the body points are.</summary>
        public bool IsSearching { get; private set; }

        /// <summary>Part of the picture that the next network needs.</summary>
        public PictureArea Area { get; private set; }

        /// <summary>
        /// True while somebody stands or walks in front of the player. There are no poses then, and
        /// the screen should ask for a free view.
        /// </summary>
        public bool IsCovered => guard.IsCovered;

        /// <summary>
        /// Forgets the player and searches the whole picture. Right before a new calibration.
        /// </summary>
        public void Reset()
        {
            guard.Forget();
            Search();
        }

        /// <summary>Takes the answer of the detector.</summary>
        /// <param name="boxes">Its first output.</param>
        /// <param name="scores">Its second output.</param>
        /// <param name="time">Time of the picture.</param>
        /// <returns>
        /// True when the other network has to look at the same picture. False when there is no pose in
        /// this picture.
        /// </returns>
        public bool TakePlaces(float[] boxes, float[] scores, double time)
        {
            if (!IsSearching)
            {
                throw new InvalidOperationException("The body points are next, not the detector.");
            }

            bool isSomebody = PersonFinder.TryFind(boxes, scores, Area, out PictureArea found);
            if (isFollowing)
            {
                guard.Look(isSomebody ? found : (PictureArea?)null, body, time);
                if (guard.IsCovered)
                {
                    // The followed body may already be the wrong one.
                    body = guard.Place;
                    Area = guard.Beside(body);
                    return false;
                }
            }
            else if (isSomebody)
            {
                body = found;
                isFollowing = true;
            }
            else
            {
                return false;
            }

            Area = body;
            IsSearching = false;
            return true;
        }

        /// <summary>Takes the answer of the network for the body points.</summary>
        /// <param name="points">Its first output.</param>
        /// <param name="presence">
        /// Its second output, from 0 to 1. Without a person the points still look certain, so only
        /// this number tells that nobody is there.
        /// </param>
        /// <param name="time">Time of the picture.</param>
        /// <param name="frame">Receives the pose with its time, but only when there is one.</param>
        /// <returns>False when the player is gone or somebody else covers them.</returns>
        public bool TakePoints(float[] points, float presence, double time, PoseFrame frame)
        {
            if (IsSearching)
            {
                throw new InvalidOperationException("The detector is next, not the body points.");
            }

            if (points.Length != PoseReader.PointCount * PoseReader.PointValues)
            {
                throw new ArgumentException("This is not the output for the body points.");
            }

            PictureArea next = PoseReader.Follow(points, Area);
            if (!(presence >= LeastPresence) || !next.IsUsable)
            {
                Search();
                return false;
            }

            bool isPlayer = guard.Follow(next, time);
            if (isPlayer)
            {
                PoseReader.Read(points, Area, view, frame);
                frame.Time = time;
            }

            body = isPlayer ? next : guard.Place;
            Area = guard.Beside(body);
            IsSearching = true;
            return isPlayer;
        }

        // The largest person is followed next, wherever they stand. The kept place lets the guard
        // switch back when the player is seen there, and the flow refuses anybody at another place.
        private void Search()
        {
            isFollowing = false;
            IsSearching = true;
            Area = PictureArea.Whole(view);
        }
    }
}
