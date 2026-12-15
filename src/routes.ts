import { type RouteConfig, index, layout, route } from '@react-router/dev/routes'

export default [
  layout('SiteLayout.tsx', [
    index('pages/Home.tsx'),
    route('game/:id', 'pages/GamePage.tsx'),
    route('play/:id', 'pages/PlayPage.tsx'),
    route('engine', 'pages/Engines.tsx'),
    route('engine/upload', 'pages/UploadInfo.tsx'),
    route('runners', 'pages/Runners.tsx'),
    route('runners/:id', 'pages/RunnerDetail.tsx'),
    route('cli', 'pages/CliToken.tsx'),
    route('register', 'pages/Register.tsx'),
    route('tournament', 'pages/Tournaments.tsx'),
    route('tournament/new', 'pages/TournamentNew.tsx'),
    route('tournament/:id', 'pages/TournamentDetail.tsx'),
    route('docs/:slug?', 'pages/Docs.tsx'),
    route('admin', 'pages/AdminLayout.tsx', [
      index('pages/Admin.tsx'),
      route('activity', 'pages/AdminActivity.tsx'),
    ]),
    // Static routes win over these; see RESERVED_HANDLES.
    route(':login', 'pages/UserProfile.tsx'),
    route(':login/:engineName', 'pages/EngineDetail.tsx'),
    route('*', 'pages/NotFound.tsx'),
  ]),
] satisfies RouteConfig
