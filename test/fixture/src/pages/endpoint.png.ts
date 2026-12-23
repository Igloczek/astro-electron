import { readFile } from "node:fs/promises";

// A generated binary file. The trailing text, which PNG readers ignore, looks
// like paths the build rewrites in text files.
export const GET = async () => {
  const photo = await readFile("src/assets/photo.png");
  const paths = Buffer.from(' "/public/pixel.svg" "/astro-electron/" ');
  return new Response(Buffer.concat([photo, paths]), {
    headers: { "Content-Type": "image/png" },
  });
};
