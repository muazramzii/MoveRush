using System;
using System.Threading;
using System.Threading.Tasks;

namespace MoveRush.Network
{
    /// <summary>Clock and waiting, replaceable so that tests do not have to wait.</summary>
    public interface INetworkTime
    {
        /// <summary>Current time in UTC.</summary>
        DateTimeOffset Now { get; }

        /// <summary>Waits without blocking a thread.</summary>
        /// <param name="duration">How long to wait.</param>
        /// <param name="cancel">Ends the wait early.</param>
        /// <returns>Completes after the wait.</returns>
        Task Delay(TimeSpan duration, CancellationToken cancel);
    }

    /// <summary>The clock of this computer.</summary>
    public sealed class SystemNetworkTime : INetworkTime
    {
        /// <inheritdoc />
        public DateTimeOffset Now => DateTimeOffset.UtcNow;

        /// <inheritdoc />
        public Task Delay(TimeSpan duration, CancellationToken cancel) => Task.Delay(duration, cancel);
    }
}
