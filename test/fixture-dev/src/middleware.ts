import { defineMiddleware } from "astro:middleware";

// Turns requests for actions without a user away by rewriting them.
export const onRequest = defineMiddleware((context, next) =>
  context.url.pathname.startsWith("/_actions/") &&
  !context.request.headers.has("x-fixture-user")
    ? next("/login")
    : next(),
);
