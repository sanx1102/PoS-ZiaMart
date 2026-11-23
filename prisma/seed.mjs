import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Memulai seeding data awal PoS Zia Mart...");

  // 1. Seed Pengguna (Owner & Kasir)
  const passwordHash = await bcrypt.hash("password123", 10);

  const owner = await prisma.user.upsert({
    where: { username: "owner" },
    update: {},
    create: {
      nama_lengkap: "Owner Zia Mart",
      username: "owner",
      password: passwordHash,
      role: "OWNER",
      no_telp: "081234567890",
    },
  });

  const kasir = await prisma.user.upsert({
    where: { username: "kasir1" },
    update: {},
    create: {
      nama_lengkap: "Siti Rahma (Kasir 1)",
      username: "kasir1",
      password: passwordHash,
      role: "KASIR",
      no_telp: "082345678901",
    },
  });

  console.log("✅ User berhasil di-seed:", { owner: owner.username, kasir: kasir.username });

  // 2. Seed Kategori Produk
  const kategoriList = ["Makanan Ringan", "Minuman", "Sembako", "Perlengkapan Rumah", "Rokok"];
  for (const nama of kategoriList) {
    const existing = await prisma.kategori.findFirst({ where: { nama_kategori: nama } });
    if (!existing) {
      await prisma.kategori.create({ data: { nama_kategori: nama } });
    }
  }
  console.log("✅ Kategori awal berhasil di-seed.");

  // 3. Seed Supplier Awal
  const suppliers = [
    { nama_supplier: "PT Sumber Alfaria Grosir", no_telp: "0751-123456", jenis_supplier: "Biasa", alamat: "Jl. Raya Padang-Bukittinggi" },
    { nama_supplier: "Dapur Mama Roti & Kue (Konsinyasi)", no_telp: "081987654321", jenis_supplier: "Konsinyasi", alamat: "Lubuk Begalung, Padang" },
  ];

  for (const s of suppliers) {
    const existing = await prisma.supplier.findFirst({ where: { nama_supplier: s.nama_supplier } });
    if (!existing) {
      await prisma.supplier.create({ data: s });
    }
  }
  console.log("✅ Supplier awal berhasil di-seed.");

  console.log("🎉 Seeding selesai dengan sukses!");
}

main()
  .catch((e) => {
    console.error("❌ Error saat seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
