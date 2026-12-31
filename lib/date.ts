// flickr dates have no time zone
export function monthOf(taken: string) {
  const [y, m] = taken.split(/[- ]/).map(Number);
  if (y === 2016 && m === 1) return ""; // camera clock reset
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
