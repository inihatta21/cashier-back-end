import "dotenv/config";
import { defineConfig as ormConfig, postgres15, postgresDriver } from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";

export default definePrismaConfig({
  orm: ormConfig({
    contract: {
      path: "./prisma/schema.prisma",
      requiredCapabilities: [...postgres15, ...postgresDriver],
    },
    db: {
      // Gunakan DIRECT_URL (port 5432) untuk migrasi Supabase; fallback ke DATABASE_URL
      connection: process.env["DIRECT_URL"] || process.env["DATABASE_URL"]!,
    },
  }),
});
