// Shared by two pages, so it ends up in its own chunk next to the scripts.
import noise from "../assets/noise.png?url";
import picture from "../assets/script.png";

export const assetURL = noise;
// Astro writes the URL of an imported image itself.
export const imageURL = picture.src;
