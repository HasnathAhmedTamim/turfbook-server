import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";

async function main() {
  const password = process.env.SEED_PASSWORD ?? "Test1234!";
  const passwordHash = await bcrypt.hash(password, 12);

  const users = [
    { name: "TurfBook Player", email: "player@turfbook.test", role: "PLAYER" as const },
    { name: "TurfBook Owner", email: "owner@turfbook.test", role: "OWNER" as const },
    { name: "TurfBook Admin", email: "admin@turfbook.test", role: "ADMIN" as const },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        role: user.role,
        passwordHash,
        isBlocked: false,
      },
      create: {
        name: user.name,
        email: user.email,
        role: user.role,
        passwordHash,
      },
    });
  }

  console.log("Seed users ready:");
  for (const user of users) {
    console.log(`- ${user.email} (${user.role})`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
