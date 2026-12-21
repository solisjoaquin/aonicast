import { Navigate, pathOf, Route } from "@/useRoute";
import { ComponentProps } from "react";

/** A link to a page of the app that opens without reloading it. */
export function RouteLink({
  to,
  navigate,
  ...props
}: { to: Route; navigate: Navigate } & Omit<
  ComponentProps<"a">,
  "href" | "onClick"
>) {
  return (
    <a
      href={pathOf(to)}
      onClick={(event) => {
        // Let the browser open new tabs and windows itself.
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        navigate(to);
      }}
      {...props}
    />
  );
}
