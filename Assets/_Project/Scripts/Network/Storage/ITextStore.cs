namespace MoveRush.Network.Storage
{
    /// <summary>Keeps one text between two starts of the game.</summary>
    public interface ITextStore
    {
        /// <summary>Reads the text.</summary>
        /// <returns>The text, or null if there is none.</returns>
        string Read();

        /// <summary>Replaces the text. The old one survives if this fails.</summary>
        /// <param name="text">Text to keep.</param>
        void Write(string text);

        /// <summary>Puts an unreadable text aside, so that it can be examined later.</summary>
        void SetAside();
    }
}
