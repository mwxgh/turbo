/** @type {import('next').NextConfig} */
const nextConfig = {
  // Self-contained server for the Docker image (deploy/web.Dockerfile sets
  // NEXT_OUTPUT=standalone); `next start` keeps working everywhere else.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  // @repo/ui and @repo/types ship TypeScript source (no build step)
  transpilePackages: ['@repo/ui', '@repo/types'],
  // Type errors are caught by `check-types`, which turbo runs before every build
  typescript: { ignoreBuildErrors: true },
  async redirects() {
    const to = (source, destination) => ({
      source,
      destination,
      permanent: true,
    })
    return [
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
