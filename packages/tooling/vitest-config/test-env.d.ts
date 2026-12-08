export declare function isLocalHost(hostname: string): boolean
export declare function assertLocalUrl(
  url: string,
  name: string,
  explicitVar: string,
): string
export declare function testRedisUrl(): string
export declare function testElasticsearchUrl(): string
export declare function testDatabaseUrl(app?: string): string
export declare function migrateTestDatabase(app?: string): void
