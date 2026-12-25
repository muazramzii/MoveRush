using System;

namespace MoveRush.Motion.BlazePose
{
    /// <summary>
    /// Decides which network looks at which part of the picture. The search of the whole picture
    /// only runs until somebody is found. After that the second network follows this body and does
    /// not care about people behind it. Somebody who walks past in front can still take it over.
    /// Whoever runs the networks may do so at any speed: this class only says what comes next and
    /// takes the answers.
    /// </summary>
    public sealed class PoseTracker
    {
        private const float LeastPresence = 0.5f;

        private readonly CameraView view;

        /// <summary>Starts with a search.</summary>
        /// <param name="view">How the camera delivers its picture.</param>
        public PoseTracker(CameraView view)
        {
            this.view = view;
            Reset();
        }

        /// <summary>True when the detector is next, false when the body points are.</summary>
        public bool IsSearching { get; private set; }

        /// <summary>Part of the picture that the next network needs.</summary>
        public PictureArea Area { get; private set; }

        /// <summary>Forgets the player and searches the whole picture.</summary>
        public void Reset()
        {
            IsSearching = true;
            Area = PictureArea.Whole(view);
        }

        /// <summary>Takes the answer of the detector.</summary>
        /// <param name="boxes">Its first output.</param>
        /// <param name="scores">Its second output.</param>
        /// <returns>
        /// True when somebody was found. The other network can then look at the same picture.
        /// </returns>
        public bool TakePlaces(float[] boxes, float[] scores)
        {
            if (!IsSearching)
            {
                throw new InvalidOperationException("The body points are next, not the detector.");
            }

            if (!PersonFinder.TryFind(boxes, scores, Area, out PictureArea body))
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
        /// <param name="frame">Receives the pose, except for its time.</param>
        /// <returns>False when the player is gone. The next picture is searched again.</returns>
        public bool TakePoints(float[] points, float presence, PoseFrame frame)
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
                Reset();
                return false;
            }

            PoseReader.Read(points, Area, view, frame);
            Area = next;
            return true;
        }
    }
}
