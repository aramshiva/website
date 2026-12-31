import localFont from "next/font/local";

const condensed = localFont({
  src: "./libre-caslon-condensed-latin-wght-normal.woff2",
  variable: "--caslon-condensed",
  weight: "400 700",
});
const text = localFont({
  src: "./libre-caslon-text-latin-400-normal.woff2",
  variable: "--caslon-text",
  weight: "400",
});

export const caslon = `${condensed.variable} ${text.variable}`;
