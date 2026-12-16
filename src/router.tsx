import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Ziyaret edilen sayfa 30 sn taze sayılır; linke dokunulunca/üzerine gelinince önceden yüklenir.
    defaultStaleTime: 30_000,
    defaultPreload: "intent",
  });

  return router;
};
