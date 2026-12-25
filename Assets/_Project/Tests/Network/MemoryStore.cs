using System.IO;
using MoveRush.Network.Storage;

namespace MoveRush.Tests.Network
{
    /// <summary>Keeps the text in memory and can pretend that the disk is full.</summary>
    public sealed class MemoryStore : ITextStore
    {
        public string Text { get; set; }

        public string Broken { get; private set; }

        public bool IsFull { get; set; }

        public string Read() => Text;

        public void Write(string text)
        {
            if (IsFull)
            {
                throw new IOException("full");
            }

            Text = text;
        }

        public void SetAside()
        {
            Broken = Text;
            Text = null;
        }
    }
}
