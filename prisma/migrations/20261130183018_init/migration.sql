-- CreateTable
CREATE TABLE `users` (
    `id_user` INTEGER NOT NULL AUTO_INCREMENT,
    `nama_lengkap` VARCHAR(100) NOT NULL,
    `no_telp` VARCHAR(20) NULL,
    `username` VARCHAR(50) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `role` ENUM('KASIR', 'OWNER') NOT NULL DEFAULT 'KASIR',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_username_key`(`username`),
    PRIMARY KEY (`id_user`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shift` (
    `id_shift` INTEGER NOT NULL AUTO_INCREMENT,
    `id_user` INTEGER NOT NULL,
    `waktu_buka` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `waktu_tutup` DATETIME(3) NULL,
    `saldo_awal` DECIMAL(12, 2) NOT NULL,
    `total_penjualan_tunai` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `saldo_fisik` DECIMAL(12, 2) NULL,
    `selisih` DECIMAL(12, 2) NULL,
    `status` ENUM('AKTIF', 'TUTUP') NOT NULL DEFAULT 'AKTIF',
    `catatan` TEXT NULL,

    PRIMARY KEY (`id_shift`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kategori` (
    `id_kategori` INTEGER NOT NULL AUTO_INCREMENT,
    `nama_kategori` VARCHAR(100) NOT NULL,

    PRIMARY KEY (`id_kategori`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `supplier` (
    `id_supplier` INTEGER NOT NULL AUTO_INCREMENT,
    `nama_supplier` VARCHAR(150) NOT NULL,
    `no_telp` VARCHAR(20) NULL,
    `alamat` TEXT NULL,
    `jenis_supplier` VARCHAR(50) NOT NULL DEFAULT 'Biasa',

    PRIMARY KEY (`id_supplier`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `barang` (
    `id_barang` INTEGER NOT NULL AUTO_INCREMENT,
    `id_kategori` INTEGER NOT NULL,
    `id_supplier` INTEGER NOT NULL,
    `barcode` VARCHAR(100) NULL,
    `nama_barang` VARCHAR(200) NOT NULL,
    `satuan` VARCHAR(50) NOT NULL DEFAULT 'Pcs',
    `harga_modal` DECIMAL(12, 2) NOT NULL,
    `harga_jual` DECIMAL(12, 2) NOT NULL,
    `stok` INTEGER NOT NULL DEFAULT 0,
    `stok_minimum` INTEGER NOT NULL DEFAULT 5,
    `tanggal_kadaluarsa` DATETIME(3) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `barang_barcode_key`(`barcode`),
    PRIMARY KEY (`id_barang`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transaksi` (
    `id_transaksi` INTEGER NOT NULL AUTO_INCREMENT,
    `no_faktur` VARCHAR(50) NOT NULL,
    `id_user` INTEGER NOT NULL,
    `id_shift` INTEGER NOT NULL,
    `tanggal_transaksi` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `total_harga` DECIMAL(12, 2) NOT NULL,
    `total_bayar` DECIMAL(12, 2) NOT NULL,
    `kembalian` DECIMAL(12, 2) NOT NULL,
    `metode_pembayaran` VARCHAR(50) NOT NULL DEFAULT 'Tunai',
    `sumber_transaksi` VARCHAR(50) NOT NULL DEFAULT 'Offline',

    UNIQUE INDEX `transaksi_no_faktur_key`(`no_faktur`),
    PRIMARY KEY (`id_transaksi`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `detail_transaksi` (
    `id_detail` INTEGER NOT NULL AUTO_INCREMENT,
    `id_transaksi` INTEGER NOT NULL,
    `id_barang` INTEGER NOT NULL,
    `jumlah` INTEGER NOT NULL,
    `harga_modal` DECIMAL(12, 2) NOT NULL,
    `harga_satuan` DECIMAL(12, 2) NOT NULL,
    `subtotal` DECIMAL(12, 2) NOT NULL,

    PRIMARY KEY (`id_detail`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `shift` ADD CONSTRAINT `shift_id_user_fkey` FOREIGN KEY (`id_user`) REFERENCES `users`(`id_user`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `barang` ADD CONSTRAINT `barang_id_kategori_fkey` FOREIGN KEY (`id_kategori`) REFERENCES `kategori`(`id_kategori`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `barang` ADD CONSTRAINT `barang_id_supplier_fkey` FOREIGN KEY (`id_supplier`) REFERENCES `supplier`(`id_supplier`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaksi` ADD CONSTRAINT `transaksi_id_user_fkey` FOREIGN KEY (`id_user`) REFERENCES `users`(`id_user`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transaksi` ADD CONSTRAINT `transaksi_id_shift_fkey` FOREIGN KEY (`id_shift`) REFERENCES `shift`(`id_shift`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_transaksi` ADD CONSTRAINT `detail_transaksi_id_transaksi_fkey` FOREIGN KEY (`id_transaksi`) REFERENCES `transaksi`(`id_transaksi`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `detail_transaksi` ADD CONSTRAINT `detail_transaksi_id_barang_fkey` FOREIGN KEY (`id_barang`) REFERENCES `barang`(`id_barang`) ON DELETE RESTRICT ON UPDATE CASCADE;
