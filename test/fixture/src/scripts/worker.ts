import noise from "../assets/noise.png?url";

// oxlint-disable-next-line unicorn/require-post-message-target-origin -- Dedicated workers have no targetOrigin argument.
self.postMessage(noise);
