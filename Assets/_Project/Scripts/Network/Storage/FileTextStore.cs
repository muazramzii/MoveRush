using System.IO;
using System.Text;

namespace MoveRush.Network.Storage
{
    /// <summary>Keeps the text in a file that is never half written.</summary>
    public sealed class FileTextStore : ITextStore
    {
        private readonly string path;

        /// <summary>Creates the store. Nothing is read or written yet.</summary>
        /// <param name="path">File to use. Its folder is created when needed.</param>
        public FileTextStore(string path)
        {
            this.path = Path.GetFullPath(path);
        }

        /// <inheritdoc />
        public string Read() => File.Exists(path) ? File.ReadAllText(path, Encoding.UTF8) : null;

        /// <inheritdoc />
        public void Write(string text)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            string next = path + ".tmp";
            using (var stream = new FileStream(next, FileMode.Create, FileAccess.Write))
            {
                byte[] bytes = Encoding.UTF8.GetBytes(text);
                stream.Write(bytes, 0, bytes.Length);
                stream.Flush(true);
            }

            if (File.Exists(path))
            {
                File.Replace(next, path, null);
            }
            else
            {
                File.Move(next, path);
            }
        }

        /// <inheritdoc />
        public void SetAside()
        {
            if (!File.Exists(path))
            {
                return;
            }

            string broken = path + ".broken";
            File.Delete(broken);
            File.Move(path, broken);
        }
    }
}
