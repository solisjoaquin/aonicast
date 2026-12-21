import { useEffect, useState } from "react";

const PARAM = "article";

function readAddress(): string | null {
  return new URLSearchParams(window.location.search).get(PARAM);
}

/** Keeps the open article in the address, so it can be reloaded and shared. */
export function useOpenArticle() {
  const [articleId, setArticleId] = useState(readAddress);

  useEffect(() => {
    const onPopState = () => setArticleId(readAddress());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = (id: string | null) => {
    if (id === articleId) return;
    window.history.pushState(null, "", id ? `/?${PARAM}=${id}` : "/");
    setArticleId(id);
    window.scrollTo(0, 0);
  };
  return {
    articleId,
    openArticle: (id: string) => navigate(id),
    goHome: () => navigate(null),
  };
}
