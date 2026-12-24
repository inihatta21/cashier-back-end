# CA$HIER Backend API

REST API untuk aplikasi kasir CA$HIER. API menggunakan JSON untuk request/response biasa dan berjalan pada prefix `/v1`.

## Persyaratan

- Node.js yang mendukung ES Modules
- PostgreSQL 15 atau lebih baru
- npm

## Menjalankan aplikasi

1. Install dependency:

   ```bash
   npm install
   ```

2. Salin `.env.example` menjadi `.env`, lalu sesuaikan konfigurasi:

   ```env
   JWT_SECRET="ganti-dengan-secret-yang-kuat"
   DATABASE_URL="postgresql://user:password@localhost:5432/mydb"
   PORT=3000
   ```

3. Pastikan database dan schema sudah disiapkan, lalu jalankan server:

   ```bash
   npm start
   ```

Server berjalan pada `http://localhost:3000`. Cek status dengan `GET /v1/health`.

## Autentikasi

Endpoint yang memerlukan autentikasi menerima access token melalui header:

```http
Authorization: Bearer <access_token>
Cookie: refresh_token=<refresh_token>
```

Login mengembalikan `access_token` di response dan mengatur cookie `refresh_token` HttpOnly. Sertakan keduanya pada request terautentikasi. Token membawa `role`, `user_id`, dan `businesses_id` untuk pemeriksaan akses.

## Alur awal

### Daftarkan owner

```http
POST /v1/auth/register/owner
Content-Type: application/json
```

```json
{
  "full_name": "Marco",
  "email": "marco026@gmail.com",
  "phone_number": "081234567890",
  "password": "password-123"
}
```

### Login

```http
POST /v1/auth/login
Content-Type: application/json
```

```json
{
  "email": "marco026@gmail.com",
  "password": "password-123",
  "role": "OWNER"
}
```

Nilai `role` adalah `OWNER` atau `KARYAWAN`.

### Daftarkan bisnis

Gunakan token owner hasil login.

```http
POST /v1/businesses/register
```

```json
{
  "business_name": "Kopi Senja",
  "location": "Mataram, NTB",
  "category": "MAKANAN_CAFFE"
}
```

Kategori yang didukung: `MAKANAN_CAFFE`, `FARMASI`, `TOKO`, `PAKAIAN`.

## Daftar endpoint

Semua path di tabel berikut relatif terhadap `/v1`.

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/health` | Publik | Status server |
| POST | `/auth/register/owner` | Publik | Daftar owner |
| POST | `/auth/login` | Publik | Login owner/karyawan |
| POST | `/auth/refresh-token` | Refresh token | Buat access token baru |
| POST | `/businesses/register` | Owner | Daftarkan bisnis |
| PATCH | `/businesses/current` | Owner | Ubah nama dan lokasi bisnis |
| GET | `/businesses/:business_id/products/schema` | Login | Ambil skema kolom produk |
| POST | `/businesses/:business_id/products/schema` | Owner | Tambah definisi kolom kustom |
| PUT | `/businesses/:business_id/products/schema` | Owner | Ganti definisi kolom kustom |
| GET | `/businesses/:business_id/products` | Login | Daftar produk |
| POST | `/businesses/:business_id/products` | Owner | Tambah produk |
| PUT | `/businesses/:business_id/products/:product_id` | Owner | Ubah produk |
| DELETE | `/businesses/:business_id/products/:product_id` | Owner | Hapus produk |
| GET | `/employees` | Owner | Daftar karyawan |
| POST | `/employees` | Owner | Tambah karyawan |
| PUT | `/employees/:employee_id` | Owner | Ubah karyawan |
| DELETE | `/employees/:employee_id` | Owner | Hapus karyawan |
| GET | `/dashboard/summary?date=YYYY-MM-DD` | Login | Ringkasan dashboard |
| POST | `/transactions` | Login | Catat transaksi checkout |
| GET | `/transactions?date=YYYY-MM-DD&page=1&limit=20` | Login | Laporan dan riwayat transaksi |
| GET | `/transactions/:transaction_id` | Login | Detail transaksi |
| GET | `/transactions/export?date=YYYY-MM-DD&format=csv` | Owner | Unduh laporan CSV atau PDF |
| PATCH | `/profile` | Owner | Ubah nama, email, dan telepon |
| PATCH | `/profile/password` | Owner/Karyawan | Ubah password akun |

## Contoh request penting

### Tambah produk

```http
POST /v1/businesses/biz_98765/products
```

```json
{
  "product_code": "445566",
  "name": "Air Mineral",
  "stock": 20,
  "price": 5000,
  "custom_attributes": {}
}
```

### Tambah karyawan

```http
POST /v1/employees
```

```json
{
  "full_name": "Alexis",
  "id_employees": "12eer45545",
  "phone_number": "085784523833",
  "password": "password-123"
}
```

### Catat transaksi

```http
POST /v1/transactions
```

```json
{
  "items": [
    { "product_id": "prd_01", "quantity": 2 }
  ],
  "payment_method": "CASH"
}
```

Metode pembayaran yang diterima: `CASH`, `QRIS`, `TRANSFER`, `DEBIT`, dan `CREDIT`. Transaksi mengurangi stok produk setelah data transaksi dan item dibuat. Keranjang kosong mengembalikan `400 EMPTY_CART`, produk yang tidak tersedia `404 PRODUCT_NOT_FOUND`, dan stok kurang `422 INSUFFICIENT_STOCK`.

### Ubah profile dan password

```http
PATCH /v1/profile
```

```json
{
  "full_name": "Marco",
  "email": "marco026@gmail.com",
  "phone_number": "081234567890"
}
```

```http
PATCH /v1/profile/password
```

```json
{
  "current_password": "password-lama",
  "new_password": "password-baru-123"
}
```

### Export laporan

```http
GET /v1/transactions/export?date=2025-12-23&format=csv
```

Format `csv` dan `pdf` dikirim sebagai file attachment. Endpoint mengembalikan `404 NO_DATA_TO_EXPORT` bila tidak ada transaksi pada tanggal tersebut.

## Format error

Error dikirim sebagai JSON dengan status HTTP yang sesuai. Contoh validasi:

```json
{
  "status": "error",
  "code": "VALIDATION_ERROR",
  "message": "Periksa kembali data yang dimasukkan.",
  "errors": {
    "field_name": ["Nilai tidak valid."]
  }
}
```

## Menjalankan test

```bash
npm test
```

Jalankan satu file test:

```bash
npm test -- --runInBand test/transactions.test.js
```

Test endpoint menggunakan Jest dan Supertest.
