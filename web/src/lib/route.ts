import { useCallback, useEffect, useState } from "react";

export type Route = { name: "overview" } | { name: "cases"; upload?: true } | { name: "case"; id: string } | { name: "log" } | { name: "workspace" };

export function parseRoute(search: string): Route {
  const params = new URLSearchParams(search);
  const id = params.get("case");
  if (id) return { name: "case", id };
  const view = params.get("view");
  if (view === "cases") return params.get("new") ? { name: "cases", upload: true } : { name: "cases" };
  if (view === "log" || view === "workspace") return { name: view };
  return { name: "overview" };
}

/** True for a plain left click; modified clicks should fall through to the browser (new tab etc.). */
export function isPlainClick(e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; button: number }): boolean {
  return !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
}

export function routeHref(r: Route): string {
  if (r.name === "case") return `/?case=${encodeURIComponent(r.id)}`;
  if (r.name === "overview") return "/";
  if (r.name === "cases" && r.upload) return "/?view=cases&new=1";
  return `/?view=${r.name}`;
}

export function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState(() => parseRoute(window.location.search));
  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.search));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const navigate = useCallback((r: Route) => {
    window.history.pushState(null, "", routeHref(r));
    setRoute(r);
  }, []);
  return [route, navigate];
}
