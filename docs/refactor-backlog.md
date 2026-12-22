# Refactor Backlog — BudgetMate (finance-web)

Dibuat sebagai bagian dari sesi refactor maintainability (2026-12-21), berbasis analisis struktur
proyek (task `1817b98a-7b0d-87b9-9e21-ff0b5da442a7`).

> **Penting:** Sesi refactor saat ini bersifat **behavior-preserving** — TIDAK mengubah UI maupun
> logic. Semua item di bawah ini **mengubah perilaku/keamanan/logic**, sehingga **sengaja ditunda**
> dan harus dikerjakan pada sesi lanjutan. Jangan dikerjakan bersamaan dengan dekomposisi struktural.

## P0 — Kritis

1. **Enforce `has_ai_access` di sisi server.** Endpoint AI saat ini hanya cek auth, sehingga semua
   user terautentikasi bisa memanggil LLM. `has_ai_access` sudah dikembalikan oleh
   `app/api/v1/auth/register/route.ts` dan `app/api/v1/auth/login/route.ts`, tetapi tidak di-enforce
   di route AI (mis. `app/api/ai/sessions/[id]/messages/route.ts`).
2. **Tambah test integrasi API** untuk auth + minimal satu resource CRUD. Saat ini 171 test semuanya
   pure-logic; auth/CRUD/route handler **nol test**.
3. **Perbaiki test "yatim" yang tidak dieksekusi Jest.** Jest memakai `roots: ['<rootDir>/src']` dan
   `testMatch: ['**/__tests__/**/*.test.ts']`, sehingga:
   - `app/api/v1/backup/export/route.test.ts`
   - `app/api/v1/backup/import/route.test.ts`
   berada di luar roots dan tidak pernah dijalankan. Verifikasi juga `backupService.test.ts`
   (dilaporkan sebagai test yatim ketiga). Pindahkan ke lokasi yang dikenali Jest atau hapus jika
   sudah tidak relevan.

## P1 — Tinggi

4. **Ganti enkripsi token klien yang bukan enkripsi nyata.** `src/utils/crypto.ts` memakai
   base64 + reverse dengan kunci `NEXT_PUBLIC_CRYPTO_KEY` ber-fallback hardcode
   `finance-app-secret-key-2024`; token tersimpan di `localStorage` (rentan XSS). Arah perbaikan:
   pindah ke `httpOnly` cookie atau AES-GCM (Web Crypto API).
5. **Hilangkan N+1 query** di `app/api/v1/transfers/route.ts`.
6. **Aktifkan security headers.** `secureResponse` di `src/lib/api/response.ts` sudah didefinisikan
   (mis. `X-Frame-Options: DENY`) tetapi tidak pernah dipanggil.
7. **Rotasi refresh token** (saat ini mutex refresh sudah benar, tetapi refresh token tidak dirotasi).
8. **Pecah komponen >800 baris sisanya** (di luar 6 god component yang sudah direfactor pada sesi ini).

## P2 — Menengah

9. **Kembalikan CI** (type-check + lint + test). Workflow GitHub Actions dilaporkan sengaja dihapus
   sebanyak 3 kali.
10. **Pasang Playwright.** Script `test:e2e` merujuk Playwright tetapi konfigurasi/dependency tidak
    terpasang.
11. **Unifikasi validasi transfer dengan Zod** (konsistensi dengan modul lain).
12. **Konsolidasi duplikasi** `src/components/*` vs `src/features/*`.
13. **Refactor 22 file >400 baris sisanya** (di luar 6 yang dikerjakan sesi ini).

## Investigasi Keamanan / Teknis

14. **Audit commit `21a437c "remove malware"`** — layak diselidiki sebagai langkah keamanan
    supply-chain.
15. **Cek leftover mock di halaman produksi.** `src/mocks/localStorageService` masih di-import di
    `app/(app)/accounts/page.tsx`, `app/(app)/dashboard/page.tsx`, dan `src/hooks/useDashboardFilters.ts`.
    Verifikasi apakah ini sisa kode mock yang perlu dibersihkan.

## Temuan Riset Dekomposisi (2026-12-21)

Ditemukan saat memetakan 6 god component. Semua mengubah perilaku → ditunda.

16. **Updater state impure di `AIChatPanel.handleSend`** — `lastMsg.content = aiText` memutasi
    objek di array `prev` (`src/components/analytics/AIChatPanel.tsx` ±520–525); berisiko pada
    StrictMode double-invoke.
17. **Side effect di dalam updater** — `setIsGlobalSelectAll(false)` dipanggil di dalam updater
    `setSelectedTransactionIds` (`app/(app)/transactions/page.tsx` ±575–584).
18. **Deps effect self-referential** — effect yang men-set `visibleYear` juga memiliki `visibleYear`
    di deps (`src/components/period/PeriodRangeSelector.tsx` ±205–212); risiko loop laten.
19. **Dead code bernuansa mock** — `buildAccountMetadata` dengan akun hardcode
    (`'Checking Account-2'`, dll.) di `PeriodRangeSelector.tsx` ±49–77, diekspor tanpa konsumen.
20. **Duplikasi `getIconComponent` dengan fallback berbeda** — dashboard (FaWallet), budgets
    (FaGift), `src/utils/iconUtils.ts` (FaGift + validasi typeof). Unifikasi = perubahan perilaku.
21. **`formatNetTotal` hardcode IDR** (`app/(app)/transactions/page.tsx` ±772–775) padahal ada
    `useFormattedCurrency`.
22. **ESLint gagal sejak awal** (33 `no-undef`) karena `.playwright-mcp/*.cjs` dan
    `stitch-export/capture.cjs` ikut di-lint; perlu keputusan ignore/konfigurasi.
23. **Jest worker force-exit** ("worker process has failed to exit gracefully") — indikasi open
    handle/teardown bocor.
24. **Divergensi presisi akhir-hari** (`'T23:59:59'` vs `'T23:59:59.999'`) antar halaman, mis.
    `app/(app)/budgets/page.tsx` ±105–106 vs ±592–596.

## Catatan

- Daftar ini tidak dimaksudkan lengkap; bisa bertambah seiring temuan review.
- Prioritas mengikuti hasil analisis (P0 → P1 → P2).
