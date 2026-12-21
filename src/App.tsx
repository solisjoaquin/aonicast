import { ArticlePage } from "@/articles/ArticlePage";
import { useOpenArticle } from "@/articles/useOpenArticle";
import { Home } from "@/home/Home";
import { Layout } from "@/Layout";

export default function App() {
  const { articleId, openArticle, goHome } = useOpenArticle();
  return (
    <Layout onHome={goHome}>
      {articleId === null ? (
        <Home onOpenArticle={openArticle} />
      ) : (
        <ArticlePage key={articleId} articleId={articleId} onBack={goHome} />
      )}
    </Layout>
  );
}
