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
| GET | `/businesses/:business_id/products/schema` | OWNER, KARYAWAN | Ambil skema kolom produk |
| POST | `/businesses/:business_id/products/schema` | Owner | Tambah definisi kolom kustom |
| PUT | `/businesses/:business_id/products/schema` | Owner | Ganti definisi kolom kustom |
| GET | `/businesses/:business_id/products` | OWNER, KARYAWAN | Daftar produk |
| POST | `/businesses/:business_id/products` | OWNER, KARYAWAN | Tambah produk |
| PUT | `/businesses/:business_id/products/:product_id` | OWNER, KARYAWAN | Ubah produk |
| DELETE | `/businesses/:business_id/products/:product_id` | Owner | Hapus produk |
| GET | `/employees` | Owner | Daftar karyawan |
| POST | `/employees` | Owner | Tambah karyawan |
| PUT | `/employees/:employee_id` | Owner | Ubah karyawan |
| DELETE | `/employees/:employee_id` | Owner | Hapus karyawan |
| GET | `/dashboard/summary?date=YYYY-MM-DD` | OWNER, KARYAWAN | Ringkasan dashboard |
| POST | `/transactions` | KARYAWAN | Catat transaksi checkout |
| GET | `/transactions?date=YYYY-MM-DD&page=1&limit=20` | OWNER, KARYAWAN | Laporan dan riwayat transaksi |
| GET | `/transactions/:transaction_id` | KARYAWAN | Detail transaksi |
| GET | `/transactions/export?date=YYYY-MM-DD&format=csv` | Owner | Unduh laporan CSV atau PDF |
| PATCH | `/profile` | Owner | Ubah nama, email, dan telepon |
| PATCH | `/profile/password` | OWNER | Ubah password akun |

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

## Panduan integrasi frontend per endpoint

### Header untuk request terproteksi

Kirim header Authorization untuk semua endpoint terproteksi selain `POST /auth/refresh-token`, yang menggunakan refresh cookie saja. Health check, register owner, dan login juga tidak memakai Authorization. Contoh endpoint terproteksi dengan `curl`:

```bash
curl -X GET "http://localhost:3000/v1/employees" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Cookie: refresh_token=$REFRESH_TOKEN" \
  -H "Accept: application/json"
```

Untuk request dengan JSON body, tambahkan `Content-Type: application/json` dan kirim body menggunakan `JSON.stringify(payload)` di frontend. Browser perlu `credentials: "include"` agar refresh cookie ikut terkirim. Refresh cookie hanya untuk memperbarui access token, sedangkan access token tetap dikirim di header Bearer.

### Referensi request endpoint

Semua path pada daftar berikut dimulai dengan `/v1`. Contoh response sukses memakai bentuk yang diterima frontend; field error selalu berupa JSON.

| Endpoint | Request frontend | Response sukses |
|---|---|---|
| `GET /health` | Tanpa header auth atau body | `200 { status, message }` |
| `POST /auth/register/owner` | JSON: `full_name: string`, `email: string`, `phone_number: string`, `password: string` | `201`, `data` berisi `user_id`, nama, email, role |
| `POST /auth/login` | JSON: `email: string`, `password: string`, `role: "OWNER" \| "KARYAWAN"` | `200`, simpan `data.access_token`; browser menerima cookie refresh |
| `POST /auth/refresh-token` | Kirim refresh cookie; tanpa body | `200`, ganti access token dengan `data.access_token` |
| `POST /businesses/register` | OWNER; JSON `business_name: string`, `location: string`, `category: string` (`MAKANAN_CAFFE`/`FARMASI`/`TOKO`/`PAKAIAN`) | `201`, `data.business_id` dan detail bisnis |
| `PATCH /businesses/current` | OWNER; JSON `business_name: string`, `location: string` | `200`, data bisnis yang diperbarui |
| `GET /businesses/{business_id}/products/schema` | OWNER/KARYAWAN; path `business_id: string` | `200`, `data.core_fields` dan `data.custom_fields` |
| `POST /businesses/{business_id}/products/schema` | OWNER; path `business_id: string`; JSON `custom_fields: Array<{ key: string, label: string, type: "string" \| "number" \| "integer" \| "boolean" \| "date", required: boolean }>` | `200`, daftar field tersimpan |
| `PUT /businesses/{business_id}/products/schema` | OWNER; path `business_id: string`; body sama dengan POST schema | `200`, daftar field terbaru |
| `GET /businesses/{business_id}/products` | OWNER/KARYAWAN; path `business_id: string`; query opsional `search: string`, `page: integer`, `limit: integer`, `stock_status: "ALL" \| "AVAILABLE" \| "LOW_STOCK" \| "OUT_OF_STOCK"` | `200`, `data` dan `meta` pagination |
| `POST /businesses/{business_id}/products` | OWNER/KARYAWAN; path `business_id: string`; JSON `product_code: string`, `name: string`, `stock: integer`, `price: number`, `custom_attributes: object` | `201`, produk yang dibuat |
| `PUT /businesses/{business_id}/products/{product_id}` | OWNER/KARYAWAN; path `business_id: string`, `product_id: string`; JSON field produk seperti POST (`product_code: string`, `name: string`, `stock: integer`, `price: number`, `custom_attributes: object`) | `200`, produk yang diperbarui |
| `DELETE /businesses/{business_id}/products/{product_id}` | OWNER; path `business_id: string`, `product_id: string` | `200`, pesan sukses |
| `GET /employees` | OWNER; tanpa body atau query | `200`, `data` array karyawan |
| `POST /employees` | OWNER; JSON `full_name: string`, `id_employees: string`, `phone_number: string`, `password: string` | `201`, data karyawan tanpa password |
| `PUT /employees/{employee_id}` | OWNER; path `employee_id: string`; JSON `full_name: string`, `phone_number: string`, `password: string` | `200`, data karyawan yang diperbarui |
| `DELETE /employees/{employee_id}` | OWNER; path `employee_id: string` | `200`, pesan sukses |
| `GET /dashboard/summary?date=YYYY-MM-DD` | OWNER/KARYAWAN; query `date: string` dengan format `YYYY-MM-DD` | `200`, tanggal, `total_transactions`, `total_revenue` |
| `POST /transactions` | KARYAWAN; JSON `items: Array<{ product_id: string, quantity: integer }>`, `payment_method: string` | `201`, ID/kode transaksi, total, waktu |
| `GET /transactions?date=YYYY-MM-DD&page=1&limit=20` | OWNER/KARYAWAN; query opsional `date: string` (`YYYY-MM-DD`), `page: integer`, `limit: integer` | `200`, `summary` dan array `data` |
| `GET /transactions/{transaction_id}` | KARYAWAN; path `transaction_id: string` | `200`, data transaksi, kasir, serta item |
| `GET /transactions/export?date=YYYY-MM-DD&format=csv` | OWNER; query `date: string` (`YYYY-MM-DD`), `format: "csv" \| "pdf"` | `200`, file attachment; baca nama dari `Content-Disposition` |
| `PATCH /profile` | OWNER; JSON `full_name: string`, `email: string`, `phone_number: string` | `200`, profil akun terbaru |
| `PATCH /profile/password` | OWNER; JSON `current_password: string`, `new_password: string` (minimal 8 karakter) | `200`, pesan sukses |

### Pola pemanggilan dari frontend

1. Daftarkan owner lalu login untuk memperoleh access token dan refresh cookie.
2. Pada setiap request terlindungi, lampirkan access token sebagai `Authorization: Bearer ...` dan sertakan cookie.
3. Periksa status HTTP sebelum membaca response sukses. Untuk error, baca JSON `code`, `message`, dan bila ada `errors` untuk ditampilkan di form.
4. Bila menerima `401`, panggil refresh-token menggunakan cookie. Jika refresh gagal, arahkan pengguna login kembali. Bila menerima `403`, tampilkan pesan akses ditolak dan jangan mengulang request dengan role yang sama.
5. Saat export, gunakan `response.blob()` alih-alih `response.json()`.

> Catatan integrasi: CORS credentials belum dikonfigurasi di backend. Jika frontend memakai origin berbeda dari API, backend perlu mengizinkan origin frontend dan credential sebelum browser dapat mengirim refresh cookie.
