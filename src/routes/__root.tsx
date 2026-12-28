import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import css from '~/index.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: 'CityClub · Credenciamento de parceiros' },
      { name: 'description', content: 'Canal oficial da CityClub para credenciamento de empresas parceiras.' },
      { name: 'theme-color', content: '#0a0a0a' },
    ],
    links: [{ rel: 'stylesheet', href: css }, { rel: 'icon', href: '/logo.png' }],
  }),
  component: () => (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('tema')==='escuro')document.documentElement.classList.add('dark')}catch(e){}" }} />
      </head>
      <body><Outlet /><Scripts /></body>
    </html>
  ),
})
