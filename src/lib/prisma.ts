import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

declare global {
  var prisma: PrismaClient | undefined;
}

function createPrismaClient() {
  const directUrl = process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL;

  if (directUrl) {
    const pool = new Pool({ connectionString: directUrl });
    return new PrismaClient({ adapter: new PrismaPg(pool) });
  }

  return new PrismaClient({
    datasources: {
      db: {
        url: "postgresql://postgres:postgres@localhost:5432/postgres",
      },
    },
  });
}

export const prisma = global.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.prisma = prisma;
}
