# Hasil pengujian API Cashier dengan Postman

- Waktu run: 27 Desember 2026, 17:44 WITA
- Runner: Postman CLI 1.104.0
- Target: `http://127.0.0.1:3001/v1` dengan PostgreSQL disposable di `/tmp/cashier-test-pg`, port 55432. API dijalankan dengan `DATABASE_URL` lokal dan secret JWT khusus tes; Supabase tidak digunakan.
- Cakupan: 132 skenario pada koleksi; 122 skenario aktif dieksekusi dan 10 dilewati sesuai status Notion (8 Perlu konfirmasi, 2 Fitur tertunda).
- Hasil: 99 lulus, 23 gagal. Total 297 assertion, 40 gagal.
- Koleksi lolos lint: 132 request, 0 error, 0 warning.

## Skenario gagal

| Kasus | HTTP aktual | Catatan |
|---|---:|---|
| TC-006–TC-009 | 422 | Body pendaftaran bisnis ditolak validasi karena memuat `owner_id`. |
| TC-012 | 422 | Validasi body terjadi sebelum konflik bisnis yang diharapkan (409). |
| TC-019 | 401 | API mengembalikan autentikasi gagal, bukan ROLE_MISMATCH 403. |
| TC-030 | 403 | API mengembalikan FORBIDDEN_ACCESS, bukan UNAUTHENTICATED 401. |
| TC-031–TC-032 | 404 | API mengembalikan NOT_FOUND, bukan UNAUTHENTICATED 401. |
| TC-033–TC-034, TC-038–TC-039 | 401 | HTTP sesuai; kode aktual UNAUTHORIZED, berbeda dari UNAUTHENTICATED. |
| TC-036, TC-053 | 403 | API mengembalikan BUSINESS_ACCESS_DENIED, bukan BUSINESS_NOT_FOUND 404. |
| TC-064 | 201 | Tanggal kedaluwarsa invalid diterima, bukan ditolak dengan 422. |
| TC-109–TC-110 | 403 | Akses OWNER ke detail transaksi ditolak. |
| TC-128–TC-132 | 404 | Endpoint `/support/tickets` tidak tersedia pada API yang diuji. |

Laporan ringkas Postman ada di file YAML di folder ini. File executions yang memuat response body dan token tetap berada di `/tmp`, tidak disalin ke repo.
