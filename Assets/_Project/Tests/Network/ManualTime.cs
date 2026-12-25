using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using MoveRush.Network;

namespace MoveRush.Tests.Network
{
    /// <summary>A clock that jumps over every wait and remembers it.</summary>
    public sealed class ManualTime : INetworkTime
    {
        public DateTimeOffset Now { get; set; } = new DateTimeOffset(2027, 1, 4, 12, 0, 0, TimeSpan.Zero);

        public List<double> Pauses { get; } = new List<double>();

        public Task Delay(TimeSpan duration, CancellationToken cancel)
        {
            cancel.ThrowIfCancellationRequested();
            Pauses.Add(duration.TotalSeconds);
            Now += duration;
            return Task.CompletedTask;
        }

        public void Pass(double seconds) => Now += TimeSpan.FromSeconds(seconds);
    }
}
