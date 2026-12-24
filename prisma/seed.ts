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

  const owner = await prisma.user.findUnique({
    where: { email: "owner@turfbook.test" },
  });

  if (!owner) {
    throw new Error("Owner seed account was not created");
  }

  const turfs = [
    {
      name: "Turf Nation",
      imageUrl:
        "https://cdn.prosystem.com.bd/images/TurfNation/1759907168401-img-20250528-wa0008.jpg",
      description:
        "Dedicated 5v5 and 6v6 football pitches, cricket nets, changing rooms, free parking, and an on-site cafe.",
      location: "A, 115, 116 Bir Uttam Mir Shawkat Sarak, Dhaka",
      pricePerHour: "2500",
      openHour: 6,
      closeHour: 23,
    },
    {
      name: "TOP TURF",
      description:
        "Rooftop arena near Bashundhara Gate, suitable for 4-a-side games with playing kits and refreshments.",
      location: "Ka 9/a, Entry gate, Hazi Latif Mansion, Bashundhara, Dhaka",
      pricePerHour: "667",
      openHour: 6,
      closeHour: 23,
    },
    {
      name: "JAFF Arena & Academy",
      imageUrl:
        "https://jaff.com.bd/public/img/single_image/ZfUyabout.jpg",
      description:
        "Popular indoor 5v5, 6v6, and 7v7 futsal venue opposite Jamuna Future Park with changing rooms and a canteen.",
      location: "RC6F+RR6, Bashundhara Main Gate, Dhaka",
      pricePerHour: "1600",
      openHour: 6,
      closeHour: 23,
    },
    {
      name: "DBox Sports Complex",
      imageUrl:
        "https://api.dboxsports.com/uploads/facilities/2181dd25c02f47cd.png?w=960",
      description:
        "Multi-sport Mirpur complex for 5v5 and 6v6 futsal, swimming, and badminton. Standard cleats and boots are prohibited on the turf.",
      location: "Mirpur, Dhaka",
      pricePerHour: "1667",
      openHour: 6,
      closeHour: 23,
    },
    {
      name: "Rivershore Sports Arena",
      imageUrl:
        "https://fitnessprobd.com/wp-content/uploads/2026/11/rivershore-sports-arena-hazaribagh-1.webp",
      description:
        "Spacious international-standard pitch suited for 7-a-side football in West Dhanmondi and Hazaribagh.",
      location: "West Dhanmondi / Hazaribagh, Old Dhaka",
      pricePerHour: "2333",
      openHour: 6,
      closeHour: 23,
    },
    {
      name: "NDE Sports Facility",
      imageUrl:
        "https://fitnessprobd.com/wp-content/uploads/2026/11/nde-sports-facility-bashundhara.webp",
      description:
        "Well-maintained artificial pitch for 4v4 to 6v6 matches with changing rooms and washrooms.",
      location: "RCGM+67M, Road 5, Dhaka",
      pricePerHour: "1500",
      openHour: 6,
      closeHour: 23,
    },
    {
      name: "OFFSIDE - Home of Football",
      description:
        "Budget-friendly 5v5 and 6v6 futsal ground with bright floodlights and accessible pricing.",
      location: "422 Abdus Sobhan Dhali Road, Dhaka",
      pricePerHour: "1550",
      openHour: 6,
      closeHour: 23,
    },
    {
      name: "Aziz Manzil Sports Complex",
      imageUrl:
        "https://azizmanzilsc.com/media/DSC00944.jpg",
      description:
        "Centrally located Segunbagicha venue for quick evening football and multi-sport sessions.",
      location: "Segunbagicha, Dhaka",
      pricePerHour: "1000",
      openHour: 6,
      closeHour: 23,
    },
    {
      name: "Team Ground Sports Arena",
      description:
        "FIFA-standard futsal turf with competitive off-peak morning rates.",
      location: "Manikdia, Motaleb Khan Chattar Road, Dhaka",
      pricePerHour: "1400",
      openHour: 6,
      closeHour: 23,
    },
    {
      name: "East Court Arena",
      description:
        "Open 24 hours with a spacious 6v6 and 7v7 pitch, drainage for rainy matches, and on-site parking.",
      location: "Dhaka",
      pricePerHour: "2500",
      openHour: 0,
      closeHour: 24,
    },
  ];

  for (const turf of turfs) {
    const existing = await prisma.turf.findFirst({
      where: { ownerId: owner.id, name: turf.name },
    });

    if (existing) {
      await prisma.turf.update({
        where: { id: existing.id },
        data: {
          ...turf,
          pricePerHour: turf.pricePerHour,
          isActive: true,
        },
      });
    } else {
      await prisma.turf.create({
        data: {
          ownerId: owner.id,
          ...turf,
          pricePerHour: turf.pricePerHour,
          isActive: true,
        },
      });
    }
  }

  await prisma.turf.updateMany({
    where: { ownerId: owner.id, name: "Stripe Test Turf" },
    data: { isActive: false },
  });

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
