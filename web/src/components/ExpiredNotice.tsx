import { routeHref } from "../lib/route";
import { Callout, linkClass } from "./ui";

export default function ExpiredNotice() {
  return (
    <Callout kind="warning" role="none">
      This case wasn't found. Demo workspaces are deleted after 24 hours, so yours may have expired and a fresh one was created.{" "}
      <a href={routeHref({ name: "cases" })} className={linkClass}>Back to the case list</a>
    </Callout>
  );
}
