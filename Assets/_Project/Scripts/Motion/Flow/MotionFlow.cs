using System;

namespace MoveRush.Motion.Flow
{
    /// <summary>
    /// Leads the player from the camera to the run and back into it after an interruption. Gestures
    /// leave this class only while a run is going on, so nothing done in a pause can arrive late.
    /// </summary>
    public sealed class MotionFlow
    {
        private readonly MotionSettings settings;
        private readonly PracticeLog practice = new PracticeLog();
        private readonly StartTimer timer = new StartTimer();

        private MotionInterpreter interpreter;
        private string device;
        private bool paused;

        /// <summary>Starts without a camera.</summary>
        /// <param name="settings">Thresholds and times.</param>
        public MotionFlow(MotionSettings settings)
        {
            this.settings = settings;
            Search = new PlayerSearch(settings);
            Controls = new ControlChoice(practice);
        }

        /// <summary>Raised after every change of <see cref="Stage"/>.</summary>
        public event Action<MotionStage> StageChanged;

        /// <summary>Where the player is.</summary>
        public MotionStage Stage { get; private set; } = MotionStage.NoCamera;

        /// <summary>State of the camera.</summary>
        public CameraStatus Camera { get; private set; } = CameraStatus.Missing;

        /// <summary>The calibration, with its progress and with what the player has to change.</summary>
        public PlayerSearch Search { get; }

        /// <summary>How the player controls the runner.</summary>
        public ControlChoice Controls { get; }

        /// <summary>
        /// Lane of the runner, from minus one to one. The game reports it before every pose, because
        /// a runner who stumbles ignores requests.
        /// </summary>
        public int RunnerLane { get; set; }

        /// <summary>Side that the player asks for or stands on, from minus one to one.</summary>
        public int Side => interpreter?.Side ?? 0;

        /// <summary>Movements shown in practice so far.</summary>
        public PracticeMoves Practised => practice.Moves;

        /// <summary>Seconds until the run goes on. It only means something during the countdown.</summary>
        public float Countdown => timer.Left;

        /// <summary>True from the first countdown to the end of the run, also while it is interrupted.</summary>
        public bool IsInRun => Controls.IsLocked;

        /// <summary>How well the player is visible.</summary>
        public TrackingState Tracking => interpreter?.Tracking ?? TrackingState.Lost;

        /// <summary>Pace of the legs from zero to one. Always zero outside of practice and run.</summary>
        public float Pace => IsControlling ? interpreter.Pace : 0f;

        /// <summary>True while the player marches in practice or in a run.</summary>
        public bool IsMarching => IsControlling && interpreter.IsMarching;

        /// <summary>True from the moment the player ducks until they stand again.</summary>
        public bool IsCrouching => IsControlling && interpreter.IsCrouching;

        /// <summary>True when <see cref="StartRun"/> will be accepted.</summary>
        public bool CanStart => Stage == MotionStage.Ready && interpreter.IsReady;

        private bool IsControlling => Stage == MotionStage.Running || Stage == MotionStage.Practice;

        /// <summary>
        /// Reports the camera. One that comes back, or another one, may stand somewhere else, so the
        /// player is measured again.
        /// </summary>
        /// <param name="status">Current state.</param>
        /// <param name="name">Name of the device in use.</param>
        public void SetCamera(CameraStatus status, string name = null)
        {
            if (status == Camera && name == device)
            {
                return;
            }

            Camera = status;
            device = name;
            if (status == CameraStatus.Working)
            {
                Recalibrate();
            }
            else
            {
                Enter(MotionStage.NoCamera);
            }
        }

        /// <summary>Measures the player again. A run in progress waits for it.</summary>
        public void Recalibrate()
        {
            if (Camera == CameraStatus.Working)
            {
                Search.Restart();
                interpreter = null;
                Enter(MotionStage.Searching);
            }
        }

        /// <summary>Leaves the practice at any time.</summary>
        public void EndPractice()
        {
            if (Stage == MotionStage.Practice)
            {
                practice.End();
                interpreter.Rearm();
                Enter(MotionStage.Ready);
            }
        }

        /// <summary>Starts the countdown to a run.</summary>
        /// <param name="now">Current time.</param>
        /// <returns>False when the player is not ready.</returns>
        public bool StartRun(double now)
        {
            if (!CanStart)
            {
                return false;
            }

            Controls.IsLocked = true;
            BeginCountdown(now);
            return true;
        }

        /// <summary>Stops the run until <see cref="Resume"/>. Also right when the window loses the focus.</summary>
        public void Pause()
        {
            if (!IsInRun)
            {
                return;
            }

            paused = true;
            if (interpreter != null && Camera == CameraStatus.Working)
            {
                Enter(MotionStage.Paused);
            }
        }

        /// <summary>Ends a pause. The run goes on after a neutral stance and a countdown.</summary>
        public void Resume()
        {
            paused = false;
            if (Stage == MotionStage.Paused)
            {
                Enter(MotionStage.Returning);
            }
        }

        /// <summary>Ends the run, whatever state it is in.</summary>
        public void EndRun()
        {
            if (!IsInRun)
            {
                return;
            }

            Controls.IsLocked = false;
            paused = false;
            if (interpreter != null && Camera == CameraStatus.Working)
            {
                interpreter.Rearm();
                Enter(MotionStage.Ready);
            }
        }

        /// <summary>Evaluates a pose.</summary>
        /// <param name="frame">Pose with the time of its camera picture.</param>
        /// <param name="now">Current time of the same clock.</param>
        /// <returns>A gesture for the run, or none.</returns>
        public MotionGesture Process(PoseFrame frame, double now)
        {
            if (Camera != CameraStatus.Working)
            {
                return MotionGesture.None;
            }

            if (interpreter == null)
            {
                Search.Lanes = Controls.Lanes;
                Search.Add(frame);
                FollowSearch();
                return MotionGesture.None;
            }

            interpreter.Jump = Controls.Jump;
            interpreter.Lanes = Controls.Lanes;
            interpreter.RunnerLane = RunnerLane;
            MotionGesture gesture = interpreter.Process(frame, now);
            if (Stage == MotionStage.Practice)
            {
                if (practice.Add(gesture, interpreter.Side, interpreter.IsMarching))
                {
                    EndPractice();
                }

                return MotionGesture.None;
            }

            Follow(now);
            return Stage == MotionStage.Running ? gesture : MotionGesture.None;
        }

        /// <summary>Call it once per displayed picture, also when no pose arrived.</summary>
        /// <param name="now">Current time.</param>
        public void Advance(double now)
        {
            if (Camera != CameraStatus.Working)
            {
                return;
            }

            if (interpreter == null)
            {
                Search.Advance(now);
                FollowSearch();
                return;
            }

            interpreter.Advance(now);
            Follow(now);
        }

        private void FollowSearch()
        {
            if (Search.Baseline is not BodyBaseline baseline)
            {
                Enter(Search.Stage);
                return;
            }

            interpreter = new MotionInterpreter(settings, baseline);
            if (IsInRun)
            {
                Enter(paused ? MotionStage.Paused : MotionStage.Returning);
            }
            else
            {
                Enter(practice.IsOver ? MotionStage.Ready : MotionStage.Practice);
            }
        }

        private void Follow(double now)
        {
            if (paused)
            {
                Enter(MotionStage.Paused);
            }
            else if (interpreter.NeedsCalibration && Stage != MotionStage.Running)
            {
                Recalibrate();
            }
            else if (IsInRun && interpreter.Tracking == TrackingState.Lost)
            {
                Enter(MotionStage.Lost);
            }
            else if (Stage == MotionStage.Lost || Stage == MotionStage.Returning)
            {
                Return(now);
            }
            else if (Stage == MotionStage.Countdown && timer.IsOver(now))
            {
                Enter(interpreter.IsReady ? MotionStage.Running : MotionStage.Returning);
            }
        }

        private void Return(double now)
        {
            if (interpreter.IsReady)
            {
                BeginCountdown(now);
            }
            else
            {
                Enter(MotionStage.Returning);
            }
        }

        // Starts from a neutral stance again, so that a lean during the countdown moves nothing.
        private void BeginCountdown(double now)
        {
            interpreter.Rearm();
            timer.Start(now, settings.countdown);
            Enter(MotionStage.Countdown);
        }

        private void Enter(MotionStage stage)
        {
            if (stage != Stage)
            {
                Stage = stage;
                StageChanged?.Invoke(stage);
            }
        }
    }
}
