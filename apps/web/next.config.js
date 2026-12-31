/** @type {import('next').NextConfig} */
const nextConfig = {
  // Self-contained server for the Docker image (deploy/web.Dockerfile sets
  // NEXT_OUTPUT=standalone); `next start` keeps working everywhere else.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  // @repo/ui and @repo/types ship TypeScript source (no build step)
  transpilePackages: ['@repo/ui', '@repo/types'],
  // Type errors are caught by `check-types`, which turbo runs before every build
  typescript: { ignoreBuildErrors: true },
  // Old links (old notifications and bookmarks); the query string goes along
  async redirects() {
    const to = (source, destination) => ({
      source,
      destination,
      permanent: true,
    })
    return [
      // Planner
      to('/planner/tasks', '/planner/calendar'),
      to('/planner/list', '/planner/all'),
      to('/planner/report', '/planner/review'),
      to('/planner/activity', '/planner/review'),
      {
        ...to('/planner', '/planner/calendar'),
        has: [{ type: 'query', key: 'view' }],
      },
      // Studio: the project generator is gone, groups moved into the library (lib/studio.ts)
      to('/studio/generator', '/studio'),
      to(
        '/studio/:category(languages|frameworks|patterns|fundamentals|tools|databases|devops|computer-science|security)',
        '/studio/library?category=:category',
      ),
    ]
  },
}

export default nextConfig
