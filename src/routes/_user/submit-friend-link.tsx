import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_user/submit-friend-link")({
  beforeLoad: () => { throw redirect({ to: "/", statusCode: 301, replace: true }); },
});
