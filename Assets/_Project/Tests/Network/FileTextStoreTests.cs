using System;
using System.IO;
using MoveRush.Network.Storage;
using NUnit.Framework;

namespace MoveRush.Tests.Network
{
    /// <summary>Files that survive a restart and a crash.</summary>
    public sealed class FileTextStoreTests
    {
        private string folder;

        [SetUp]
        public void Prepare() => folder = Path.Combine(Path.GetTempPath(), "moverush-" + Guid.NewGuid());

        [TearDown]
        public void Remove()
        {
            if (Directory.Exists(folder))
            {
                Directory.Delete(folder, true);
            }
        }

        [Test]
        public void TextComesBack()
        {
            var store = new FileTextStore(Path.Combine(folder, "deep", "runs.json"));
            Assert.That(store.Read(), Is.Null);
            store.Write("first");
            store.Write("Zoë");
            Assert.That(new FileTextStore(Path.Combine(folder, "deep", "runs.json")).Read(), Is.EqualTo("Zoë"));
            Assert.That(Directory.GetFiles(Path.Combine(folder, "deep")).Length, Is.EqualTo(1));
        }

        [Test]
        public void RemainsOfAnInterruptedWriteDoNoHarm()
        {
            string path = Path.Combine(folder, "runs.json");
            var store = new FileTextStore(path);
            store.Write("good");
            File.WriteAllText(path + ".tmp", "ha");
            Assert.That(store.Read(), Is.EqualTo("good"));
            store.Write("next");
            Assert.That(store.Read(), Is.EqualTo("next"));
        }

        [Test]
        public void DamagedFileCanBeExaminedLater()
        {
            string path = Path.Combine(folder, "runs.json");
            var store = new FileTextStore(path);
            store.SetAside();
            store.Write("bad");
            store.SetAside();
            store.Write("worse");
            store.SetAside();
            Assert.That(store.Read(), Is.Null);
            Assert.That(File.ReadAllText(path + ".broken"), Is.EqualTo("worse"));
        }
    }
}
