import { useEffect, useState } from "react";
import { EpisodeLanguage, LANGUAGES } from "../convex/podcast";

export type Route =
  | { page: "home" }
  | { page: "blog" | "embed"; id: string }
  | { page: "article"; id: string; language?: EpisodeLanguage };

export function pathOf(route: Route): string {
  if (route.page === "home") return "/";
  const path = `/${route.page}/${route.id}`;
  return route.page === "article" && route.language
    ? `${path}/${route.language}`
    : path;
}

function readRoute(): Route {
  const [page, id, code] = window.location.pathname.split("/").filter(Boolean);
  if (id && (page === "blog" || page === "embed")) return { page, id };
  if (id && page === "article") {
    const isLanguage = code !== undefined && code in LANGUAGES;
    return {
      page,
      id,
      language: isLanguage ? (code as EpisodeLanguage) : undefined,
    };
  }
  return { page: "home" };
}

/** The open page. It lives in the address, so it can be reloaded and shared. */
export function useRoute() {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const onPopState = () => setRoute(readRoute());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = (next: Route) => {
    if (pathOf(next) !== window.location.pathname) {
      window.history.pushState(null, "", pathOf(next));
    }
    setRoute(next);
    window.scrollTo(0, 0);
  };
  return { route, navigate };
}

export type Navigate = ReturnType<typeof useRoute>["navigate"];
