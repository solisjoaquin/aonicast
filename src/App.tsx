import { ArticlePage } from "@/articles/ArticlePage";
import { BlogPage } from "@/blog/BlogPage";
import { EmbedPage } from "@/embed/EmbedPage";
import { Home } from "@/home/Home";
import { Layout } from "@/Layout";
import { pathOf, useRoute } from "@/useRoute";

export default function App() {
  const { route, navigate } = useRoute();
  if (route.page === "embed") return <EmbedPage episodeId={route.id} />;
  return (
    <Layout navigate={navigate}>
      {route.page === "home" && <Home navigate={navigate} />}
      {route.page === "blog" && (
        <BlogPage key={route.id} blogId={route.id} navigate={navigate} />
      )}
      {route.page === "article" && (
        <ArticlePage
          key={pathOf(route)}
          articleId={route.id}
          language={route.language}
        />
      )}
    </Layout>
  );
}
