import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 10_000 } } })
  return createRouter({
    routeTree,
    scrollRestoration: true,
    Wrap: ({ children }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider>,
    defaultNotFoundComponent: () => (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <div><h1 className="text-2xl font-bold">Página não encontrada</h1><a href="/" className="mt-4 inline-block underline">Voltar ao início</a></div>
      </main>
    ),
  })
}
declare module '@tanstack/react-router' {
  interface Register { router: ReturnType<typeof getRouter> }
}
