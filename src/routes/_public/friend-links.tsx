import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_public/friend-links")({
  beforeLoad: () => { throw redirect({ to: "/", statusCode: 301, replace: true }); },
});
