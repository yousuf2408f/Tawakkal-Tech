import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../src/generated/prisma/client";

const ADMIN_EMAIL = "admintawakkaltech@gmail.com";
const ADMIN_PASSWORD = "tawakkaltech2026";
const ADMIN_NAME = "Tawakkal Tech Admin";

const directUrl = process.env.DIRECT_DATABASE_URL;
if (!directUrl) {
  throw new Error("DIRECT_DATABASE_URL is required to run the seed script.");
}

const pool = new Pool({ connectionString: directUrl });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        { email: ADMIN_EMAIL },
        { email: "admin@tawakkaltech.local" },
        { name: "admin" },
        { name: "Tawakkal Tech Admin" },
      ],
    },
  });

  const userData = {
    name: ADMIN_NAME,
    email: ADMIN_EMAIL,
    password: passwordHash,
    role: "SUPER_ADMIN" as const,
    isActive: true,
  };

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: userData,
    });
  } else {
    await prisma.user.create({ data: userData });
  }

  console.log(`Admin user ready — email: ${ADMIN_EMAIL}`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
