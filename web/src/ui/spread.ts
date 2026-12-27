/** Moves labels in a row apart until none covers another or leaves the room, each as close to its own middle as possible. */
export function spread(middles: readonly number[], widths: readonly number[], room: number, gap: number): number[] {
  const places = [...middles];
  const between = (i: number) => (widths[i - 1]! + widths[i]!) / 2 + gap;
  places.forEach((place, i) => {
    places[i] = Math.max(place, i === 0 ? widths[0]! / 2 : places[i - 1]! + between(i));
  });
  for (let i = places.length - 1; i >= 0; i--) {
    places[i] = Math.min(places[i]!, i === places.length - 1 ? room - widths[i]! / 2 : places[i + 1]! - between(i + 1));
  }
  return places;
}
