import { defineAction } from "astro:actions";

export const server = {
  secret: defineAction({ handler: () => "the action ran" }),
};
