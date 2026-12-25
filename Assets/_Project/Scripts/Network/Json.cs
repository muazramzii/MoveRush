using System;
using System.Globalization;
using System.IO;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace MoveRush.Network
{
    /// <summary>
    /// Reads answers field by field. A missing or unexpected field is an error at once instead of a
    /// null somewhere in the game, and nothing depends on reflection, which code stripping can break.
    /// </summary>
    public static class Json
    {
        private const int DeepestNesting = 16;

        /// <summary>Parses text that must hold one object.</summary>
        /// <param name="text">Untrusted text.</param>
        /// <returns>The object.</returns>
        /// <exception cref="ApiException">The text is something else.</exception>
        public static JObject Parse(string text)
        {
            try
            {
                using var reader = new JsonTextReader(new StringReader(text))
                {
                    DateParseHandling = DateParseHandling.None,
                    MaxDepth = DeepestNesting
                };
                return JObject.Load(reader);
            }
            catch (JsonException error)
            {
                throw new ApiException(FailureKind.BadResponse, "invalid_json", inner: error);
            }
        }

        /// <summary>Reads a text that must be present.</summary>
        /// <param name="source">Object to read from.</param>
        /// <param name="name">Name of the field.</param>
        /// <returns>The text.</returns>
        public static string Text(JObject source, string name)
        {
            return OptionalText(source, name) ?? throw Unexpected(name);
        }

        /// <summary>Reads a text that may be null or missing.</summary>
        /// <param name="source">Object to read from.</param>
        /// <param name="name">Name of the field.</param>
        /// <returns>The text or null.</returns>
        public static string OptionalText(JObject source, string name)
        {
            JToken token = source[name];
            if (token == null || token.Type == JTokenType.Null)
            {
                return null;
            }

            return token.Type == JTokenType.String ? (string)token : throw Unexpected(name);
        }

        /// <summary>Reads a whole number within bounds.</summary>
        /// <param name="source">Object to read from.</param>
        /// <param name="name">Name of the field.</param>
        /// <param name="least">Smallest accepted value.</param>
        /// <param name="most">Largest accepted value.</param>
        /// <returns>The number.</returns>
        public static long Number(JObject source, string name, long least = 0, long most = int.MaxValue)
        {
            JToken token = source[name];
            if (token is JValue { Value: long value } && value >= least && value <= most)
            {
                return value;
            }

            throw Unexpected(name);
        }

        /// <summary>Reads yes or no.</summary>
        /// <param name="source">Object to read from.</param>
        /// <param name="name">Name of the field.</param>
        /// <returns>The value.</returns>
        public static bool Flag(JObject source, string name)
        {
            return source[name] is JValue { Value: bool value } ? value : throw Unexpected(name);
        }

        /// <summary>Reads a point in time.</summary>
        /// <param name="source">Object to read from.</param>
        /// <param name="name">Name of the field.</param>
        /// <returns>The time in UTC.</returns>
        public static DateTimeOffset Time(JObject source, string name)
        {
            const DateTimeStyles Utc = DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal;
            return DateTimeOffset.TryParse(
                Text(source, name), CultureInfo.InvariantCulture, Utc, out DateTimeOffset time)
                ? time
                : throw Unexpected(name);
        }

        /// <summary>Reads a nested object.</summary>
        /// <param name="source">Object to read from.</param>
        /// <param name="name">Name of the field.</param>
        /// <returns>The object.</returns>
        public static JObject Object(JObject source, string name)
        {
            return source[name] as JObject ?? throw Unexpected(name);
        }

        /// <summary>Reads a list.</summary>
        /// <param name="source">Object to read from.</param>
        /// <param name="name">Name of the field.</param>
        /// <returns>The list.</returns>
        public static JArray List(JObject source, string name)
        {
            return source[name] as JArray ?? throw Unexpected(name);
        }

        private static ApiException Unexpected(string name)
        {
            return new ApiException(FailureKind.BadResponse, $"unexpected_field_{name}");
        }
    }
}
