using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using MoveRush.Motion.BlazePose;

namespace MoveRush.Tools.PoseCheck
{
    /// <summary>Talks to networks.py, which draws or takes a picture and runs the networks.</summary>
    internal sealed class NetworkProcess : IDisposable
    {
        private readonly Process process;

        public NetworkProcess(string python, string script, string models)
        {
            var start = new ProcessStartInfo(python)
            {
                RedirectStandardInput = true,
                RedirectStandardOutput = true
            };
            foreach (string argument in new[] { "-I", script, models })
            {
                start.ArgumentList.Add(argument);
            }

            process = Process.Start(start);
        }

        public float[] Boxes { get; } = new float[PersonFinder.PlaceCount * PersonFinder.PlaceValues];

        public float[] Scores { get; } = new float[PersonFinder.PlaceCount];

        public float[] Points { get; } = new float[PoseReader.PointCount * PoseReader.PointValues];

        public float[] Presence { get; } = new float[1];

        public void Tell(string command, params float[] numbers)
        {
            Send(command, numbers);
            Receive(new float[1]);
        }

        /// <summary>Hands over a picture instead of drawing one, with four bytes for each pixel.</summary>
        public void Show(int width, int height, byte[] picture)
        {
            Send("picture", width, height);
            process.StandardInput.BaseStream.Write(picture, 0, picture.Length);
            process.StandardInput.BaseStream.Flush();
            Receive(new float[1]);
        }

        public void Save(string path)
        {
            process.StandardInput.WriteLine("save " + path);
            Receive(new float[1]);
        }

        public void Find(in PictureArea area)
        {
            Send("find", area.CenterX, area.CenterY, area.Size, area.Angle);
            Receive(Boxes);
            Receive(Scores);
        }

        public void Locate(in PictureArea area)
        {
            Send("locate", area.CenterX, area.CenterY, area.Size, area.Angle);
            Receive(Points);
            Receive(Presence);
        }

        public void Dispose()
        {
            process.StandardInput.Close();
            process.WaitForExit(5000);
            process.Dispose();
        }

        private void Send(string command, params float[] numbers) => process.StandardInput.WriteLine(
            command + " " + string.Join(" ", numbers.Select(n => n.ToString("R", CultureInfo.InvariantCulture))));

        private void Receive(float[] target)
        {
            Span<byte> bytes = MemoryMarshal.AsBytes(target.AsSpan());
            Stream stream = process.StandardOutput.BaseStream;
            while (bytes.Length > 0)
            {
                int count = stream.Read(bytes);
                if (count == 0)
                {
                    throw new IOException("networks.py stopped. Its own message is above.");
                }

                bytes = bytes.Slice(count);
            }
        }
    }
}
