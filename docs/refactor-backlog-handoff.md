# Handoff AI Agent — Eksekusi Refactor Backlog BudgetMate

Tanggal: 2026-12-22 (diperbarui). Status: **sebagian selesai**, bukan seluruh backlog selesai.

## 1. Mulai dari sini

Dokumen ini menjelaskan pekerjaan aktual, izin pengguna, bukti verifikasi, dan pekerjaan tersisa. Baca juga `docs/refactor-backlog.md`, tetapi jangan menganggap angka baseline atau deskripsi bug di backlog sebagai kondisi terkini: sebagian sudah diperbaiki.

Scope auth backlog #4 dan #7 selesai di `b76c49a`: cookie `HttpOnly`, CSRF, rotasi dan pencabutan refresh token, review independen, serta verifikasi lokal. Pengguna mengizinkan migrasi dan pengujian pada PostgreSQL lokal `localhost:5432/finance_app`; migrasi auth sudah diterapkan.

Scope pertama struktural #8/#13, `IncomesExpensesReport`, selesai di `4a9617c`: ekstraksi behavior-preserving, unit/browser regression, dan review independen (bagian 9). Ini **bukan** penyelesaian seluruh #8/#13. Scope Playwright sebelumnya selesai di `7bcd532`. Jangan mengulang auth/migrasi atau riset yang sudah menghasilkan keputusan tanpa alasan baru.

Scope storage #15 selesai di `8b2be2d`: wrapper nyata dipindahkan ke `src/lib/storage/localStorageService.ts`, tiga import diperbarui, 21 unit regression dan dua browser regression ditambahkan, serta review independen tanpa temuan. Key/data/behavior/UI tetap sama; rincian dan batasan di bagian 9.

Scope icons #20 selesai di `63b8e4d`: resolver duplikat dipusatkan di `src/utils/iconUtils.ts`, 11 konsumen diperbarui, 22 tes helper/wiring dan empat browser regression lulus, serta review independen tanpa temuan. Map, fallback, validasi, kontrak null/undefined, picker, dan desain UI dipertahankan; rincian dan batasan di bagian 9.

Scope berikutnya #13, `CategoryDropdown`, selesai dalam commit yang memuat pembaruan CategoryDropdown pada dokumen ini: parent 505 → 287 baris, helper murni dan panel terkontrol diekstrak, 33 tes helper dan empat browser regression lulus, serta review independen tanpa temuan. Props, perilaku, markup/style, lifecycle, refs, dan floating positioning dipertahankan. #13 tetap **sebagian selesai**; rincian dan batasan di bagian 9.

Scope berikutnya #13, `SavedFiltersManager`, selesai dalam commit yang memuat pembaruan SavedFiltersManager pada dokumen ini: parent 684 → 362 baris, ManageFiltersModal/SortableFilterItem dan dua instance SaveFilterNameModal terkontrol diekstrak, enam regresi browser serta review independen tanpa blocker. Props, state, perilaku async, markup/style, dan desain UI dipertahankan. #13 tetap **sebagian selesai**; rincian dan batasan di bagian 9.

Scope berikutnya #13, `BackupSection`, selesai dalam commit yang memuat pembaruan BackupSection pada dokumen ini: parent 479 → 132 baris, `useBackupImport`, `BackupImportCard`, dan helper ringkasan murni diekstrak. Delapan regresi browser lulus sebelum/sesudah ekstraksi; 17 tes helper baru lulus dan tujuh capture identik baseline. Orchestrator memeriksa source/diff dan ekuivalensi; review independen tidak tersedia karena roster anggota Team tidak diberikan pada konteks saat ini. Perilaku, UI, kontrak service, guard pemilihan file, urutan konfirmasi dan redirect dipertahankan; rincian serta batasan di bagian 9.

Scope categories #12 selesai dalam commit yang memuat pembaruan categories pada dokumen ini: facade `src/features/categories/index.ts` tanpa konsumen dihapus setelah audit resolusi modul, tanpa memindahkan atau mengubah implementasi aktif. Dua regresi browser desktop/mobile ditambah; 638 tes Jest dan 40 tes Chromium lulus, empat capture UI identik baseline. #12 tetap **sebagian selesai**; domain lain belum dibersihkan. Rincian serta batasan di bagian 9.

Scope labels #12 selesai di `3d14e9623be20e8c11664cd26c2a42010e0a4a8a`: facade `src/features/labels/index.ts` tanpa importer dihapus, service dan seluruh source aktif lainnya tetap identik dengan baseline. Empat regresi browser desktop/mobile ditambah; 638 tes Jest dan 44 tes Chromium lulus, delapan capture UI identik baseline. Commit khusus dibuat setelah permintaan eksplisit pengguna dan diverifikasi melalui Git; rincian serta batasan di bagian 9. #12 tetap **sebagian selesai**.

Scope accounts #12 selesai di `e44671bafeebc7726b0379130e212faecdd7a971`: facade `src/features/accounts/index.ts` tanpa importer dihapus setelah audit resolusi modul, tanpa perubahan service, hook, halaman, komponen atau style. Dua regresi browser desktop/mobile ditambah; 638 tes Jest dan 46 tes Chromium lulus, delapan capture UI identik baseline. Satu commit khusus dibuat setelah verifikasi dan hash/isi/statusnya dikonfirmasi melalui Git. Rincian serta batasan di bagian 9; #12 tetap **sebagian selesai**.

Scope budgets #12 selesai di `0de2eb5f176a8137bcd74a55ff218df4a92ec06c`: facade tanpa importer dihapus setelah audit resolusi modul dan baseline, tanpa perubahan source aktif lainnya. Dua regresi browser desktop/mobile ditambah; TypeScript/ESLint, 638 tes Jest dan 48 tes Chromium lulus. Enam pasangan capture byte-identical; dua capture filter masing-masing berbeda 13 piksel sudut border dengan selisih kanal maksimal 2, tanpa perubahan layout/konten. Rincian serta batasan di bagian 9; #12 tetap **sebagian selesai**.

Scope analytics #12 selesai di `9b82a7f0263daf6379b5c0505ebbd32031799f62`: facade tanpa importer dihapus setelah audit resolusi modul dan baseline **8/8**; seluruh **413 source aktif lainnya identik**. TypeScript/ESLint, **638 tes Jest** dan **50 tes Chromium lulus**. Tujuh pasangan capture identik; satu filter mobile berbeda pada kliping/overlay header/footer dan sudut border, sementara konten filter lainnya identik. Satu commit khusus dibuat setelah verifikasi dan hash/isi/statusnya dikonfirmasi melalui Git. Rincian bukti serta keterbatasan di bagian 9; #12 tetap sebagian selesai.

Scope transactions #12 selesai di `f0b12d6903ba144f49ce975e506ca94ecae38beb`: facade tiga re-export tanpa importer dihapus setelah audit resolusi modul (**412 file / 1.788 referensi**) dan baseline browser **2/2**; seluruh **412 file tracked `src`/`app` lainnya identik** dengan baseline. TypeScript/ESLint **lulus**; Jest **637 lulus, 1 gagal, 9 dilewati**. Satu kegagalan berasal dari tes auth yang sudah ada dan tidak terkait perubahan ini: `jwt.test.ts` membuat token pada waktu terkunci `2026-12-21T00:00:00Z` dengan masa berlaku 24 jam, lalu memverifikasinya dengan jam nyata, sehingga gagal sejak `2026-12-22T00:00:00Z`. **52 tes Chromium lulus**; dua capture shell desktop/mobile identik. Satu commit khusus dibuat setelah verifikasi dan hash/isi/statusnya dikonfirmasi melalui Git. Kegagalan Jest tersebut diperbaiki pada scope terpisah (bagian 10), sehingga suite kembali **638 lulus**. Rincian di bagian 9; #12 tetap sebagian selesai.

Scope debts #12 selesai di `1125b1a78d5624398c8cdbd61636f1006b238c95`: facade satu re-export tanpa importer dihapus setelah audit resolusi modul (**411 file / 1.785 referensi**) dan baseline browser **2/2** pada spec baru `e2e/debts-shell.spec.ts`; seluruh **410 file tracked `src`/`app` lainnya identik** dengan baseline selain perubahan scope `jwt.test.ts`. TypeScript/ESLint, **638 tes Jest** dan **54 tes Chromium lulus**; dua capture shell desktop/mobile identik. Satu commit khusus dibuat setelah verifikasi dan hash/isi/statusnya dikonfirmasi melalui Git. Rincian di bagian 9; #12 tetap sebagian selesai.

Perbaikan tes auth yang kedaluwarsa: `jwt.test.ts` selesai di `19585d28f01f507ffc4afca560b96e02a957dadd`; `refreshSession.test.ts` di-commit di `76edb1a70b765949849f0b407937f8d02fb6ece3` (hash diverifikasi Orchestrator melalui Git). Keduanya hanya mengubah tes, bukan implementasi; rincian di bagian 10.

Scope transfers #12 **terverifikasi tanpa staging atau commit** (TRF-12-01). Facade `src/features/transfers/index.ts` dihapus setelah audit menemukan nol konsumen di repo. Seluruh 410 file tracked lain di `src`/`app` identik dengan HEAD. Review independen tidak menemukan blocker kode. TypeScript/ESLint lulus; Jest 638 lulus / 9 dilewati; Chromium 56 lulus / 1 dilewati. Capture desktop dan mobile identik dengan baseline. Rincian di bagian 9. #12 tetap **sebagian selesai** (auth belum dibersihkan).

## 2. Proyek dan batas kewenangan

- Workspace: `D:\Project\FinanceApp\finance-web`.
- Branch aktif: `fix/refactor-backlog`, dibuat dari `refactor/maintainability`.
- Stack: Next.js 16 App Router, React 19, TypeScript strict, Prisma 7/PostgreSQL, Jest 29, npm.
- Environment lokal: Windows, Git Bash, Node.js v24.22.1.
- Komunikasi Bahasa Indonesia; kode mengikuti konvensi proyek.
- Pengguna meminta **commit baru per scope selesai**. Jangan amend, melewati hooks/signing, atau mengubah git config.
- Izin prepared-only sebelumnya **digantikan** oleh izin eksplisit pengguna untuk migrasi auth pada PostgreSQL lokal `localhost:5432/finance_app`. Hanya `20261221000000_add_refresh_sessions` yang diterapkan. Tidak ada izin reset, seed, `db push`, migrasi lain, database lain, atau produksi; jangan mengulangi migrasi yang sudah selesai.
- `prisma generate` tidak menerapkan migrasi, tetapi jangan menyamakan keberhasilannya dengan kesiapan database.
- Tidak ada izin push, deploy, membuat PR, publikasi, menulis sistem bersama, atau rewrite history.
- Jangan membaca `.env`/kredensial, menjalankan payload historis, atau menonaktifkan verifikasi TLS.
- Jangan menimpa perubahan pengguna. Jangan mencampur refactor struktural behavior-preserving dengan perubahan behavior/security dalam satu scope.
- Untuk delegasi Team, gunakan hanya identitas/roster dan kemampuan delegasi yang diberikan host sesi baru; jangan menyalin identitas sesi lama atau memakai jalan alternatif jika ditolak.

### Desain auth yang sudah disetujui pengguna

Pengguna menjawab “ya, setuju” terhadap:

- Token browser pindah dari localStorage ke cookie httpOnly.
- Proteksi CSRF.
- Refresh token disimpan sebagai hash di server, dirotasi, dan dicabut saat logout.
- Sesi legacy diminta login ulang.
- Migrasi awalnya prepared-only. Pengguna selanjutnya berkata “Tuntaskan auth #4/#7, aku mengijinkan untuk menjalankan migration” dan menentukan PostgreSQL lokal `localhost:5432/finance_app`.

Izin tersebut terbatas pada scope auth dan database lokal itu, bukan produksi atau operasi destruktif. TTL lama dipertahankan (access 24 jam, refresh 7 hari); opsi access 15 menit tidak diadopsi.

## 3. Kondisi git sebelum scope auth

HEAD terverifikasi sebelum perubahan auth: `7bcd532`. Ada **8 commit** untuk eksekusi backlog.

| Commit | Scope |
| --- | --- |
| `21b0a23` | Guard akses AI berbasis flag pengguna dari database |
| `b20be5c` | Test kontrak route autentikasi |
| `65e23e0` | Batch hidrasi transfer dan shared validasi update |
| `a4c295f` | Test backup executable menggantikan placeholder yatim |
| `0fcf3bf` | Correctness state React, periode, formatter, batas tanggal |
| `73cb138` | Workflow CI baru dan ignore scratch ESLint |
| `15531b5` | Security headers terpusat |
| `7bcd532` | Dependency, konfigurasi, dan tiga smoke test Playwright |

Baseline sebelum perubahan auth: `.gitignore` modified; `docs/refactor-backlog.md` dan `docs/refactor-backlog-handoff.md` untracked; staging kosong. Cek ulang `git status` sebelum bekerja. `.gitignore` dan dokumen backlog asli adalah perubahan pengguna; jangan ikut stage/commit. Perubahan auth dan pembaruan handoff yang diminta boleh dimasukkan dalam satu commit setelah verifikasi.

## 4. Status 24 item backlog

“Implemented” untuk scope terdahulu berarti sudah dikomit dan memiliki bukti yang disebutkan, bukan jaminan semua alur produksi telah diuji. Status auth #4/#7 dicatat terpisah di bawah; tidak menutup seluruh backlog.

| # | Item | Status aktual |
| --- | --- | --- |
| 1 | Server `has_ai_access` | Implemented; 7 handler AI memakai guard |
| 2 | Integrasi API auth + CRUD | Sebagian: test orchestration route dengan mocks, bukan integrasi DB nyata |
| 3 | Test backup yatim | Implemented: 3 placeholder diganti test yang ditemukan Jest |
| 4 | Token browser/cookie | Implemented di `b76c49a`: cookie HttpOnly, CSRF global, `/auth/me`, shared transport |
| 5 | Transfer N+1 | Implemented: 4 query konstan untuk halaman nonkosong |
| 6 | Security headers | Implemented; runtime HTTP `/` dan `/login` terverifikasi |
| 7 | Rotasi refresh | Implemented di `b76c49a`; migrasi lokal diterapkan, rotasi/replay/logout/rollback diuji di PostgreSQL nyata |
| 8 | Komponen >800 baris | Sebagian: `IncomesExpensesReport.tsx` 882 → 295 baris, ekstraksi dan regresi selesai; komponen lain belum |
| 9 | CI | Workflow baru dikomit; belum dijalankan di GitHub |
| 10 | Playwright | Selesai di `7bcd532`; Chromium dan Headless Shell tersedia di cache proyek, 3/3 smoke tests lulus |
| 11 | Shared transfer Zod | Implemented |
| 12 | components/features | Sebagian: facade categories, labels, accounts, budgets, analytics dan transactions dibersihkan serta dikomit; debts dibersihkan serta dikomit di `1125b1a`; transfers terverifikasi tanpa staging atau commit (TRF-12-01); auth belum dibersihkan; canonical auth types tetap dipertahankan |
| 13 | File >400 baris | Sebagian: report pertama, CategoryDropdown (505 → 287), SavedFiltersManager (684 → 362), dan BackupSection (479 → 132) dipecah tanpa file non-test baru >400; inventaris file lain perlu dihitung ulang |
| 14 | Audit malware history | Audit lokal read-only menghasilkan bukti payload historis; remediation eksternal belum diizinkan |
| 15 | Mock storage produksi | Selesai: wrapper nyata dipindah ke lib/storage tanpa behavior change; tiga import, 21 unit tests, dua browser tests, review independen |
| 16 | AI impure updater | Implemented, termasuk snapshot chunk streaming |
| 17 | Side effect selection updater | Implemented di transactions dan account detail |
| 18 | Period effect dependency | Implemented |
| 19 | Dead account metadata | Dihapus setelah pencarian tanpa konsumen |
| 20 | Icon resolvers | Selesai: helper bersama dan 11 konsumen, map/fallback/validasi tetap, 22 tes helper/wiring + empat browser tests, review independen |
| 21 | Summary formatter | Memakai hook bersama; tidak menambah fitur multi-currency |
| 22 | ESLint scratch | Implemented; `stitch-export` sudah tidak ada, bukan di-ignore sebagai file aktif |
| 23 | Jest worker warning | Terbuka; capped workers/runInBand bukan bukti perbaikan default parallel |
| 24 | Akhir hari `.999` | Implemented pada scope yang dipetakan; regression timezone tersedia |

## 5. Perubahan penting dan lokasinya

### AI dan auth route tests

- `src/lib/auth/middleware.ts`: `AuthUser.has_ai_access`, query/mapping flag DB pada require/optional auth, dan `requireAIAuth` yang mengembalikan 403 `AI_ACCESS_DENIED`.
- Guard membaca flag DB terbaru, bukan mengandalkan JWT claim.
- `app/api/ai/config/route.ts`, `sessions/route.ts`, `sessions/[id]/route.ts`, `sessions/[id]/messages/route.ts`: total 7 handler guarded.
- `src/lib/auth/__tests__/middleware.test.ts`, `aiRoutesGuard.test.ts`, `authRoutes.test.ts`.
- Auth route tests sudah mengikuti kontrak cookie/profile tanpa token JSON; mencakup cookie flags, CSRF, error, dan transactional orchestration.
- Unit route tests memakai mocks; bedakan dari PostgreSQL integration dan browser nyata pada scope auth di bagian 8.

### Transfers

- `app/api/v1/transfers/route.ts`: list + count + satu batch akun + satu batch transaction legs = **4 query**, bukan 3.
- Hidrasi akun dan legs memiliki filter `user_id`; legs juga `deleted_at: null`.
- Akun tidak ditambah filter deleted_at agar hidrasi akun historis tidak berubah.
- Map berdasarkan account id/transfer id; response mempertahankan urutan, shape, pagination, dan null untuk akun tidak ditemukan.
- `src/lib/validation/transfer.ts`: shared `UpdateTransferSchema`; `app/api/v1/transfers/[id]/route.ts` memakai safeParse dan 400 untuk invalid payload.
- OpenAPI sudah memakai shared schema.
- `src/lib/api/__tests__/transferRoutes.test.ts`: list/create/get/update/delete, mocked Prisma, ownership/query/shape/validation/transaction assertions. Bukan semantics/constraints Prisma nyata.

### Backup tests

Dihapus karena seluruh isi berupa komentar/placeholder:

- `app/api/v1/backup/export/route.test.ts`
- `app/api/v1/backup/import/route.test.ts`
- `src/services/backupService.test.ts`

Pengganti executable:

- `src/lib/api/__tests__/backupExportRoute.test.ts`
- `src/lib/api/__tests__/backupImportRoute.test.ts`
- `src/services/__tests__/backupService.test.ts`

Menguji export/validasi/auth/version/checksum/cross-user dan client validation. Import negative cases berhenti sebelum live DB writes. Log checksum error pada negative test adalah expected console output, bukan kegagalan suite.

### Client correctness

- `src/components/analytics/AIChatPanel.tsx`: immutable message replacement dan snapshot `chunkContent` agar updater tertunda tidak membaca mutable `aiText` terbaru.
- `app/(app)/transactions/page.tsx` dan `accounts/[id]/page.tsx`: setter global select-all dipindah keluar updater selection. Rapid batched stale-event closure belum diverifikasi mounted/browser.
- Transactions summary memakai `useFormattedCurrency` dan sign prefix; shared service tetap IDR/Rp. Jangan klaim fitur multi-currency.
- `src/components/period/PeriodRangeSelector.tsx`: functional fallback visibleYear, dependency self-reference dibuang; dead metadata hardcoded dihapus.
- `.999` diterapkan pada dashboardFilters, transactionQueryFilters, budgetQueryParams, analytics page, dan account detail. Semantics local-day lalu toISOString dipertahankan; jangan menambahkan Z secara sembarang.
- `src/lib/transactions/__tests__/reactStateUpdaters.test.ts`: 14 test melalui TypeScript AST + node:vm atas callback asli, **bukan mounted React tests**.

### CI, lint, headers

- `.github/workflows/ci.yml`: ditulis baru, permissions contents:read, checkout/setup-node v4, Node 22, npm ci, prisma generate, type-check, lint, Jest runInBand. DATABASE_URL dummy CI; tidak ada langkah migrasi.
- Trigger push hanya main, PR berlaku; belum ada E2E job. Belum push/run remote. Local Node 24 vs CI 22 belum diuji sebagai matriks.
- `eslint.config.mjs`: ignore `.playwright-mcp/**`, tidak melemahkan aturan source.
- `next.config.js`: global nosniff, DENY, strict-origin-when-cross-origin, Permissions-Policy camera/microphone/geolocation disabled. CORS/rewrite lama dipertahankan; tidak menambah CSP/HSTS.

## 6. Playwright: selesai

- Commit `7bcd532` mengunci `@playwright/test` **1.58.2** dan menambahkan `playwright.config.ts` serta `e2e/smoke.spec.ts`.
- Installer bawaan berhenti saat ekstraksi Windows. Chromium 1208 dan Headless Shell dipasang dengan ekstraktor bawaan Windows dari arsip CDN resmi, di cache proyek (`PLAYWRIGHT_BROWSERS_PATH=0`), tanpa menonaktifkan TLS.
- Locator password menerima tanda `*` pada label field wajib tanpa mengubah UI. Ketiga smoke test lulus pada Chromium: header keamanan, landing page, dan formulir login publik.
- Tes publik ini tidak membuktikan login end-to-end dan tidak membutuhkan migrasi atau fixture database.

## 7. Bukti verifikasi yang sudah diperoleh

Angka di bawah adalah hasil run sesi sebelumnya, bukan perintah yang otomatis dijalankan oleh penulisan dokumen. Jalankan ulang setelah perubahan selanjutnya sebelum klaim selesai/commit.

| Verifikasi | Hasil |
| --- | --- |
| `npm run validate` setelah dependency/config/spec tersedia | Type-check dan lint lulus |
| Full Jest runInBand + detectOpenHandles setelah transfer ownership fix | 34 suites, 397 tests lulus; tidak melaporkan handles |
| Jest maxWorkers=2 | 34 suites, 397 tests lulus; warning tidak muncul pada run itu |
| Default parallel Jest | Test lulus tetapi worker failed-exit warning pernah tetap muncul |
| 3 date regression suites | 64 tests lulus pada default TZ, UTC, Europe/Berlin |
| `PLAYWRIGHT_BROWSERS_PATH=0 npm run test:e2e` | 3/3 lulus pada commit Playwright; hasil ini mendahului perubahan auth |
| `git diff --cached --check` | Lulus sebelum commit Playwright |

Tabel di atas adalah verifikasi historis sebelum auth. Migrasi auth lokal kemudian diterapkan dengan izin pengguna (bagian 8). Remote CI/deployment dan build produksi belum diverifikasi.

Perintah aman untuk fresh verification:

```bash
npm run validate
npm test -- --runInBand --detectOpenHandles
# Cache Chromium lokal proyek (Git Bash):
PLAYWRIGHT_BROWSERS_PATH=0 NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--use-system-ca" npm run test:e2e
```

Jangan menganggap runInBand menutup item #23. Jangan memakai forceExit untuk menyembunyikan warning.

## 8. Handoff auth #4 + #7: implementasi dan migrasi lokal selesai

### Server dan database

- `src/lib/auth/{jwt,cookies,csrf,profile,middleware,refreshSession}.ts`: JWT HS256-only dengan `typ`/jti, secrets lazy, akses cookie-only, profil terbaru dari DB, dan persisted refresh sessions.
- Cookies: `budgetmate_access` Path `/` (24 jam); `budgetmate_refresh` Path `/api/v1/auth` (7 hari). Keduanya HttpOnly, host-only/tanpa Domain, SameSite=Lax; Secure produksi.
- `proxy.ts` menjaga semua mutating `/api/*` dengan exact trusted Origin dari `NEXT_PUBLIC_APP_URL` dan Fetch Metadata, tanpa mempercayai Host/forwarded. Production tanpa trusted origin fail-closed. Screenshot rewrite lama tetap ada. Empat auth mutation routes juga self-gated.
- `app/api/v1/auth/{login,register,refresh,logout,me}/route.ts`: respons hanya profil, tanpa token JSON/Bearer/body refresh legacy. Login metadata/session serta register user/defaults/session atomik; cookie baru dipasang setelah commit.
- `refreshSession.ts`: hanya SHA-256 token disimpan. Rotasi memakai guarded updateMany + successor insert dalam transaksi. Semua mutation satu family (user_id + family_id) memakai PostgreSQL advisory lock; row di-read ulang setelah lock. Replay mengembalikan rejection agar family revocation **commit**. Logout mencabut family walau presented predecessor sudah rotated/revoked/expired.
- PostgreSQL lock query memakai `pg_advisory_xact_lock(hashtextextended(..., 0))::text`: cast diperlukan karena Prisma tidak dapat deserialize PostgreSQL `void`; ditemukan lewat probe DB nyata dan diperbaiki dengan regresi red/green.
- `prisma/schema.prisma` dan `prisma/migrations/20261221000000_add_refresh_sessions/migration.sql`: additive table/index/FK cascade. Dengan izin pengguna, **hanya migrasi auth tersebut** diterapkan pada `localhost:5432/finance_app`; follow-up Prisma status: **Database schema is up to date!** Tidak ada reset, seed, db push, atau produksi.
- Scratch config `node_modules/.cache/prisma-auth.config.ts` mem-pin datasource eksplisit tanpa dotenv; diabaikan Git dan tidak dikomit. Jangan membaca atau memasukkan kredensial/.env.

### Browser, kontrak, dan review fixes

- `src/services/authTransport.ts`: shared refresh single-flight, fetch credentials include, bounded satu retry, login/register/logout tidak di-refresh, streaming body tidak diulang. Axios `api.ts`, AuthContext, AI streaming, backup upload/SSE memakai transport cookie.
- `src/context/authSessionCoordinator.ts`: generation guard membuang restore/refresh/logout terlambat; `AuthContext.tsx` mengintegrasikannya. Gagal logout mempertahankan state dan tidak melaporkan sukses (`Header.tsx`).
- `authService.ts`, `useLogin.ts`, `useRegister.ts`, canonical auth types: profil tanpa token; legacy storage keys hanya dihapus. Obfuscation token/public key dihapus tanpa menghapus utilitas crypto lain.
- OpenAPI registry memakai `cookieAuth`/`refreshCookieAuth`, public auth exemptions, profil `has_ai_access`, tanpa body refresh; `docs/SETUP.md` curl memakai Origin dan cookie jar.
- Review awal menemukan logout predecessor tidak mencabut successor, register tidak atomik, algorithm allowlist hilang, stale restore, dan schema profil tidak lengkap. Semua diperbaiki; Reviewer memeriksa source/diff akhir dan menyatakan **tidak ada blocker tersisa**. F4 lintas-tab tetap limitasi terdokumentasi.

### Bukti verifikasi auth

- `refreshSession.test.ts`: **24/24 lulus** setelah regresi cast advisory lock.
- `refreshSession.integration.test.ts`: **9/9 lulus** dengan PostgreSQL nyata, AUTH_DATABASE_TESTS opt-in. Mencakup rotation/hash/family, replay isolation, concurrent rotation, predecessor logout, tiga concurrent logout/rotation runs, unique-violation rollback, dan actual register rollback saat signing gagal.
- `e2e/auth-session.spec.ts`: focused browser run **1/1 lulus** untuk login -> reload -> hilang access cookie -> refresh rotation -> logout, HttpOnly/document.cookie/localStorage assertions, DB zero active sessions. Fixture unik dibersihkan berdasarkan ID; tidak memakai akun pengguna.
- Run awal browser gagal karena Git Bash mengonversi `/api/v1` menjadi path lokal; trace membuktikan fetch ke `file:///.../api/v1/auth/me`. Run koreksi memakai `MSYS_NO_PATHCONV=1`, tanpa mengubah auth behavior atau memperpanjang timeout.
- `playwright.config.ts` mendukung validated PLAYWRIGHT_PORT (default 3100), trusted origin sesuai server, tidak reuse server saat opt-in DB. Port 3100 awalnya terpakai; gunakan 3101 tanpa menghentikan proses yang tidak diketahui.
- Fresh `npm run validate`: **lulus** TypeScript dan ESLint.
- Fresh `npm test -- --runInBand --detectOpenHandles`: **41 suites / 505 tests lulus**; 9 tes PostgreSQL opt-in skipped pada run default, sudah lulus lewat run DB terpisah. Tidak ada laporan open handles; ini tidak menutup backlog #23 default parallel.
- Fresh full Chromium dengan opt-in DB, port 3101 dan MSYS_NO_PATHCONV=1: **9/9 lulus**, termasuk smoke, CSRF pipeline, dan browser session nyata.
- Review independen akhir: **tidak ada blocker**; F1/F2/F3/F5/F6 tertutup. Reviewer menjalankan 5 targeted suites / **70 tests lulus** secara independen, tanpa DB write atau browser; bukti DB/browser di atas berasal dari Orchestrator.
- Auth + dokumentasi dikemas dalam commit `b76c49a`; `.gitignore` dan `docs/refactor-backlog.md` tidak termasuk scope commit.

Untuk pengujian DB, gunakan DATABASE_URL lokal yang telah diizinkan serta JWT secrets khusus tes melalui environment eksplisit (bukan .env). AUTH_DATABASE_TESTS=1 hanya membuka suites opt-in, bukan izin database lain. Pada Git Bash, prefix `MSYS_NO_PATHCONV=1` ketika menetapkan `NEXT_PUBLIC_API_URL='/api/v1'`.

### Batasan yang tetap berlaku

- Mutex refresh per JS context, **bukan lintas-tab**. Dua tab yang merotasi token sama dapat dianggap replay dan mencabut family; belum ada grace window/cross-tab lock.
- Belum ada cleanup berkala sesi expired; access JWT tidak dicabut seketika saat logout (cookie browser dihapus dan refresh family dicabut).
- Desain mengasumsikan UI/API same-origin; cross-site deployment dengan SameSite=Lax bukan scope baru yang didukung.
- Coordinator tests deterministik atas helper, bukan mounted React tests; browser menguji alur utama nyata.
- Build produksi, remote CI, deploy, dan auth produksi belum diverifikasi. Migrasi lokal bukan izin menerapkan di environment lain.

## 9. Handoff struktural #8/#13 dan konsolidasi

Researcher sudah menghasilkan blueprint. Tidak perlu mengulang broad discovery sebelum scope pertama; baca file aktual dan ukur ulang karena line counts berikut historis.

### Selesai: IncomesExpensesReport (882 → 295 baris)

Pengguna meminta scope pertama #8/#13 sesuai blueprint, mempertahankan perilaku/desain UI, lalu satu commit khusus setelah verifikasi. `src/components/analytics/IncomesExpensesReport.tsx` sekarang parent orchestration **295 baris**, mempertahankan default export, props/defaults, API, serta consumer analytics tanpa perubahan. Target ~170 baris blueprint bersifat indikatif: ResizeObserver dan silent-refresh effects sengaja tetap di parent agar lifecycle/dependencies tidak bergeser.

Ekstraksi yang diterapkan:

- `src/lib/analytics/incomesExpensesReport.ts`: pure helpers (301 baris) + 40 tests di `src/lib/analytics/__tests__/incomesExpensesReport.test.ts`.
- `src/components/analytics/incomes-expenses/types.ts`
- `useReportViewState.ts`, `ReportTable.tsx`, `ReportMobileList.tsx`, `ReportSettingsDropdown.tsx`, `reportStyles.ts` (CSS constant, bukan migrasi CSS module).
- Pure helpers: decimal visibility, expandable/category ids, sorting, search filtering, percentageDiff, average, periodRange (inject now), display name, mobilePercentageDiff, margins.

Preserve quirks, jangan “memperbaiki” bersamaan: absAmount sort saat ini mengurut nama; desktop percent menggunakan previous signed vs mobile abs; mobile previous 0 menghasilkan +100%; child search hasSubItems true; prefix/negative zero; ResizeObserver/data-h-fit/sticky CSS; effect deps dan silent refresh. Custom report end-date fallback tanpa .999 adalah behavior issue terpisah, bukan izin mengubahnya dalam dekomposisi.

### Bukti verifikasi scope report

- Parent 295, view state 79, desktop table 225, mobile list 180, dropdown 104, CSS constant 56, types 15, helper 301 baris. Tidak ada monolit non-test baru >400 baris. Tidak ada perubahan hook data, service, consumer, auth, database, konfigurasi, atau dependensi.
- Baseline komponen lama: **4/4 Chromium** lulus sebelum ekstraksi. Asumsi tes diperbaiki berdasarkan source/browser: SVG memakai judul aksesibel, scroll memakai instant/condition check, timezone browser di-pin UTC. Tidak ada perubahan behavior untuk membuat baseline lulus.
- `e2e/incomes-expenses-report.spec.ts`: semua `/api/**` di-intercept dan service workers diblokir; tanpa login/pengguna nyata atau database write. **6/6 regresi report** lulus: expand/collapse, settings/averages/signed percentages, modal descendant queries, sticky header/data-h-fit/horizontal overflow, silent refresh tanpa remount, mobile comparison/search, sorting parent+child kedua view, initial loading/error, failed silent refresh mempertahankan data.
- Desktop/mobile screenshot hasil ekstraksi **byte-identical** terhadap baseline pada fixture yang sama; Orchestrator membaca kedua gambar. String CSS **byte-identical**, 1683 karakter. Screenshot sementara berada di `node_modules/.cache`, tidak dikomit; ini bukti fixture tersebut, bukan jaminan semua kombinasi UI pixel-identical.
- Fresh `npm run validate`: **lulus** TypeScript + ESLint.
- Fresh `npm test -- --runInBand --detectOpenHandles`: **42 suites / 545 tests lulus**; 1 suite/9 auth PostgreSQL opt-in skipped. Tidak ada laporan open handles; ini **tidak** menutup #23 default parallel.
- Fresh full Chromium: **14 lulus / 1 auth DB opt-in skipped**, termasuk 6 report, 5 auth transport tanpa DB, dan 3 smoke. Command Git Bash: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3102 PLAYWRIGHT_BROWSERS_PATH=0 REPORT_CAPTURE=final NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--use-system-ca" npm run test:e2e -- --workers=1`.
- Reviewer independen membaca original dan seluruh source/diff hasil ekstraksi; **0 temuan / tidak ada blocker**. Reviewer sendiri menjalankan 40 helper tests, TypeScript dan scoped ESLint; browser/screenshot verification dilakukan Orchestrator, bukan Reviewer.
- Scope report dan pembaruan handoff ini disatukan dalam **satu commit baru**, terpisah dari auth. `.gitignore` dan `docs/refactor-backlog.md` adalah perubahan pengguna dan tidak disertakan.

Batasan: UI diuji di Chromium lokal dengan API fixture, bukan live analytics DB atau seluruh browser/locale/periode. Jest helper tests bukan mounted React tests; interaksi utama diuji lewat browser. Build produksi/remote CI/deploy belum diverifikasi. Quirk asli termasuk fallback custom tanpa `.999`, month overflow, signed/absolute percentage differences, dan search immediate-child sengaja dipertahankan. File besar lain, storage/icons, serta #23 tidak dikerjakan dalam scope ini.

### Scope berikutnya

- CategoryDropdown, SavedFiltersManager, dan BackupSection sudah diselesaikan sebagai scope terpisah di bawah; jangan mengulang ekstraksinya.
- Blueprint BackupSection (sekarang selesai): import summary helpers, useBackupImport, BackupImportCard; preserve file-selection race guard, merge/replace order, redirect hanya setelah confirmed result.
- Inventaris lama 29 non-test TS/TSX >400, bukan angka backlog 22 yang pasti masih akurat. Hitung ulang sebelum membuat rencana seluruh file.

### Storage #15 — selesai

Permintaan pengguna “lanjutkan” diterapkan pada scope storage berikutnya sesuai blueprint. `src/mocks/localStorageService.ts` adalah wrapper localStorage nyata, bukan dummy data; sekarang dipindahkan ke `src/lib/storage/localStorageService.ts` tanpa shim atau perubahan isi. Hash blob Git source lama dan file baru sama: `661b19c96fd9ed9794693640a7ec43646a16ff75` (normalisasi line endings Git).

- `app/(app)/dashboard/page.tsx:42`, `app/(app)/accounts/page.tsx:46`, dan `src/hooks/useDashboardFilters.ts:8`: hanya mengganti import ke `@/lib/storage/localStorageService`. Tidak ada perubahan UI atau lifecycle hook.
- Seluruh keys, exports/default service, default values, validation, error logging, widget order/visibility, preferensi, draft toggle, dan fallback dashboard filters dipertahankan. Tidak ada import source lama tersisa di kode/config.
- `src/lib/storage/__tests__/localStorageService.test.ts`: 21 characterization tests dengan fake window/localStorage dan mocked logger; mencakup SSR/defaults, persistence, malformed JSON, kegagalan get/set/remove/clear, preference merge, legacy draft fallback, filter normalization, serta API surface. Baseline path lama dan sesudah pemindahan masing-masing 21/21 lulus menurut Implementer; Reviewer menjalankan ulang 21/21.
- `e2e/storage-preferences.spec.ts`: dua regression tests Chromium untuk restore order/visibility/filter dashboard, perubahan UI dan reload, serta draft toggle/persistensi/query accounts. Semua API termasuk unknown di-intercept; init script tidak menimpa nilai yang sudah diubah ketika reload. Tidak ada login nyata atau DB write.

Verifikasi final Orchestrator:

| Perintah / pemeriksaan | Hasil aktual |
| --- | --- |
| `npm run validate` | Type-check + ESLint lulus, exit 0, setelah seluruh edit kode/tes |
| `npm test -- --runInBand --detectOpenHandles --silent` | 43 suites / 566 tests lulus; 1 suite / 9 DB tests opt-in dilewati; tidak melaporkan open handles |
| `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3102 PLAYWRIGHT_BROWSERS_PATH=0 NODE_OPTIONS='--use-system-ca' npm run test:e2e -- --workers=1` | 16 lulus, 1 auth DB test dilewati; termasuk dua storage tests |
| Hash wrapper + diff tiga consumer | Identik dengan blob lama; consumer import-only |
| Review independen | 0 temuan / tidak ada blocker; source penuh, tes, hash, scoped ESLint, tsc dan 21 unit tests diperiksa |

Dua browser tests awal gagal karena locator menganggap atribut title sebagai accessible name, padahal teks tombolnya `Draft`. Snapshot dan source mengonfirmasi penyebab; hanya locator tes diganti ke `getByTitle`, lalu suite penuh lulus. Tidak ada product fix atau perubahan timeout untuk menutupi kegagalan.

Batasan: browser memakai API fixture lokal, bukan live dashboard/accounts DB; browser lain, build produksi, remote CI/deploy belum diuji. Quirk lama tetap ada: availability check dapat throw bila getter window.localStorage throw; validasi widget order hanya panjang dan visibility hanya keberadaan key; helper raw token legacy dipertahankan untuk kontrak wrapper, tidak dipakai auth aplikasi. Hasil runInBand bukan penutupan diagnosis default parallel worker #23. Tidak ada migrasi/DB write pada scope ini.

Scope storage dan pembaruan handoff dikemas dalam commit `8b2be2d`. `.gitignore` dan `docs/refactor-backlog.md` milik pengguna tidak disertakan. Pada penutupan scope storage, icons #20 dan file besar lain belum dikerjakan; icons kemudian diselesaikan pada scope terpisah di bawah.

### Features #12

Facade re-export tak terpakai dapat dibersihkan setelah consumer search, tetapi `src/features/auth/types/auth.types.ts` adalah canonical types yang perlu dipertahankan. Perbedaan has_ai_access pada User types diselesaikan di auth scope, bukan dihapus secara buta.

#### Categories #12 — cleanup facade selesai

**CAT-12-01 — Orchestrator → pengguna; terverifikasi untuk scope cleanup.** Pengguna meminta refactor domain categories sesuai handoff, mempertahankan perilaku/UI, dan satu commit khusus setelah verifikasi. Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, baseline HEAD `26b6aec5250df2aa9bf68ae5377c640bec2fb96e`. Scope adalah penghapusan facade tanpa konsumen, dua regresi tambahan dalam spec browser existing, serta pembaruan handoff ini. Tidak ada izin scope domain lain, refactor file besar, perubahan behavior/security, auth, database, dependensi atau konfigurasi.

- `src/features/categories/index.ts` adalah facade re-export service dan dua hook, **bukan implementasi duplikat**. Pencarian konsumen serta resolusi modul TypeScript atas **416 file / 1.796 referensi modul** menemukan **nol importer** facade, termasuk import/export, require dan dynamic import literal; tidak ada computed import. File facade dihapus tanpa migrasi jalur import konsumen.
- Implementasi canonical tetap `src/services/categoryService.ts`; UI tetap `src/components/category/*`, hook tetap `src/hooks/useCategories.ts` dan `useFilteredCategories.ts`. `CategorySelect`, `TransactionCategorySelect`, dan `FilterSidebar/CategoryDropdown` memiliki kontrak/perilaku berbeda dan tidak disatukan. Picker/tree/hook tak terpakai tidak ikut dihapus. Canonical auth types dan facade domain lain tidak disentuh.
- `e2e/icon-resolvers.spec.ts` ditambah dua regresi desktop/mobile: pencarian tanpa hasil dan child match, expand tree, modal edit/cancel, default modal tambah, validasi nama kosong/satu karakter, parent-only selection, inherited type/color, clear parent, serta cancel tanpa mutasi. Semua request API memakai fixture lokal; request eksternal pada dua tes baru di-abort. Tidak ada login/DB write/CRUD nyata.
- Baseline focused `e2e/icon-resolvers.spec.ts --grep 'category settings' --workers=1` **3/3 lulus, exit 0** sebelum penghapusan facade; `npm run validate` baseline **lulus, exit 0**. Baseline empat capture desktop/mobile untuk list dan modal tambah telah dibaca visual.
- Setelah cleanup, `npm run validate && npm test -- --runInBand --detectOpenHandles --silent`: TypeScript/ESLint **lulus**, **46 suites / 638 tes Jest lulus**, satu suite/sembilan tes auth DB opt-in skipped, **exit 0**; tidak ada laporan open handles. RunInBand bukan penutupan backlog worker #23.
- Pemeriksaan blob Git terhadap **417 file tracked `src`/`app` selain facade** membuktikan semua identik dengan baseline HEAD (**nol source berubah**, exit 0); facade tidak ada dan canonical auth types masih ada. Pencarian ulang source/config setelah cleanup tidak menemukan referensi facade categories atau loader dinamis.
- Full Chromium final: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 CATEGORIES_CAPTURE=final NODE_OPTIONS='--use-system-ca' npm run test:e2e -- --workers=1`: **40 lulus / satu auth DB opt-in skipped**, 41 tes ditemukan, **exit 0**. Termasuk tiga regresi category settings (dua baru) dan empat category-dropdown existing. Baseline focused memakai prefix environment yang sama, `CATEGORIES_CAPTURE=baseline`, dan target/grep di atas.
- Empat capture `node_modules/.cache/categories-{desktop,mobile}-{initial,add}-{baseline,final}.png` **byte-identical**, dibuktikan dengan perbandingan Buffer dan SHA-256, **exit 0**. Semua capture baseline/final dibaca visual oleh Orchestrator. Capture modal mobile mencakup clipping/indikator dev asli; ini bukan perubahan CSS atau klaim seluruh UI bebas masalah. Artefak cache tidak dikomit.
- Review diff aktual serta `git diff --check` **lulus, exit 0**. Tidak ada test failure atau blocker dalam scope cleanup; warning DEP0205/Browserslist bukan kegagalan tes dan tidak diperbaiki melalui perubahan dependency/config.
- Review independen tidak tersedia karena roster memberRef Team tidak diberikan pada konteks saat ini. Tidak ada delegasi melalui identitas lama atau sarana pengganti; Orchestrator melakukan implementasi serta review source/diff aktual. Ini bukan verdict Reviewer independen.
- Batasan: browser memakai Chromium/dev server dengan API fixture, bukan integrasi CRUD/database nyata, semua browser/locale, atau build produksi. Build produksi, remote CI/deploy dan auth DB opt-in tidak dijalankan. Tidak ada klaim seluruh UI bebas masalah; kode/style/quirk asli dipertahankan. Penghapusan hanya berlaku pada facade tanpa importer dalam repo private ini, bukan izin membersihkan implementasi atau API publik lain.
- Scope commit hanya tiga file: penghapusan facade, spec browser existing, dan handoff. `.gitignore` modified serta `docs/refactor-backlog.md` untracked adalah pekerjaan pengguna dan tidak disertakan. Capture berada pada cache ignored, bukan isi commit. Tidak ada push, PR, deploy atau tindakan destruktif pada Git.
- #12 tetap **sebagian selesai**, bukan konsolidasi seluruh `components/features`. Langkah berikutnya memerlukan pilihan pengguna atas domain lain setelah audit konsumen; jangan menghapus semua facade atau memindahkan seluruh domain otomatis.

#### Labels #12 — cleanup facade selesai

**LAB-12-01 — Orchestrator → pengguna; committed dan terverifikasi di `3d14e9623be20e8c11664cd26c2a42010e0a4a8a`.** Pengguna menyetujui rekomendasi cleanup domain labels dengan “oke, kerjakan itu”: audit importer, hapus facade hanya bila tanpa konsumen, pertahankan service/UI, verifikasi desktop/mobile, dan perbarui handoff. Rekomendasi awal menyebut commit hanya jika diminta; izin implementasi tidak dianggap izin commit. Setelah menerima hasil verifikasi, pengguna meminta commit dengan pesan `refactor(labels): hapus facade tak terpakai agar jalur impor tidak ambigu`; izin ini hanya mencakup tiga file scope labels. Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, baseline HEAD `e6bdd85e847e08cc61717b019d517ea068fc80a3`. Scope hanya facade labels, regresi pada spec browser existing, dan handoff; non-goals: migrasi service/hook/UI, konsolidasi dropdown, domain lain, behavior/security, CSS, API, auth, DB, konfigurasi/dependensi, push/PR/deploy.

- Audit resolusi modul TypeScript pada **415 file / 1.793 referensi** menemukan **nol importer** facade labels dan tidak ada computed import, **exit 0**; mencakup import/export, require dan dynamic import literal. Pencarian source/config juga hanya menemukan JSDoc facade sendiri sebelum penghapusan dan tidak menemukan referensi/loader dinamis sesudahnya. `src/features/labels/index.ts` hanya re-export, **bukan implementasi duplikat**; hanya file ini dihapus tanpa staging.
- Canonical `src/services/labelService.ts`, `LabelsSection`, `LabelModal`, `LabelMultiSelect`, konsumen/filter/API, facade domain lain dan canonical auth types dipertahankan. Pemeriksaan blob Git atas **416 file tracked `src`/`app` selain facade** membuktikan semuanya identik dengan baseline, **exit 0**; facade tidak ada, canonical auth types tetap ada.
- `e2e/icon-resolvers.spec.ts` ditambah empat regresi desktop/mobile. Settings mencakup search case-insensitive/raw whitespace/no results, edit-prefill/cancel, add defaults, required-name/trim whitespace/maxLength, preset color/preview, reset pada reopen, dan cancel delete. Selection mencakup search/reset on close, ID/order, tiga pilihan/+1 badge, warna, remove/clear tanpa membuka dropdown, disjoint include/exclude query `label_ids`/`exclude_label_ids`, serta mobile offcanvas. Fixture labels opt-in; fixture tes lama tetap sama. Semua API request ditangani lokal dan tes memastikan tidak ada pageerror atau mutasi; settings juga meng-abort request eksternal.
- Baseline Chromium focused sebelum facade dihapus: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 LABELS_CAPTURE=baseline NODE_OPTIONS='--use-system-ca' npm run test:e2e -- e2e/icon-resolvers.spec.ts --grep 'labels ' --workers=1`: **4/4 lulus, exit 0**. Run pertama 2/4 lulus; tracing menunjukkan pencarian tidak ter-reset saat modal kehilangan kelas `show` tetapi focus trap transisi masih aktif. Tes diperbaiki agar menunggu `.modal` terlepas, bukan hanya `.modal.show` hilang; aplikasi/timeout tidak diubah. Run diagnosis satu tes gagal sebelum perbaikan, lalu keempat baseline lulus.
- `npm run validate` baseline dan `git diff --check` **lulus, exit 0**. Sesudah penghapusan, `npm run validate && npm test -- --runInBand --detectOpenHandles --silent`: TypeScript/ESLint **lulus**, **46 suites / 638 tes Jest lulus**, satu suite/sembilan tes auth DB opt-in skipped, **exit 0**; tidak ada laporan open handles. RunInBand bukan penutupan backlog worker #23.
- Full Chromium sesudah penghapusan: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 LABELS_CAPTURE=final NODE_OPTIONS='--use-system-ca' npm run test:e2e -- --workers=1`: **44 lulus / satu auth DB opt-in skipped**, 45 tes ditemukan, **exit 0**. Termasuk empat regresi labels baru dan seluruh regresi existing; tidak ada test failure final. Warning DEP0205/Browserslist tidak diperbaiki dengan perubahan konfigurasi/dependensi.
- Delapan capture `node_modules/.cache/labels-{desktop,mobile}-{initial,edit,add,selected}-{baseline,final}.png` **byte-identical**, dibuktikan dengan perbandingan Buffer dan SHA-256, **exit 0**. Delapan baseline dibaca visual oleh Orchestrator dan final diverifikasi identik; artefak cache ignored tidak menjadi calon isi commit. Clipping tepi modal mobile adalah kondisi baseline, bukan scope perubahan CSS.
- Review independen tidak tersedia karena roster Team tidak diberikan; Orchestrator memeriksa implementasi dan diff aktual, bukan verdict Reviewer independen. Batasan: Chromium/dev server dengan API fixture, bukan CRUD/database nyata, semua browser/locale, build produksi atau remote CI/deploy; auth DB opt-in tidak dijalankan. Quirk/HTML Swal asli dipertahankan, bukan hardening security; runInBand tidak menutup worker #23.
- Perubahan task hanya tiga file: facade deleted, spec modified dan handoff modified. Saat handoff awal semuanya **unstaged** dan index kosong; pengguna kemudian meminta satu commit khusus. Orchestrator men-stage tiga path spesifik, memeriksa seluruh cached diff/check, lalu membuat commit baru **`3d14e9623be20e8c11664cd26c2a42010e0a4a8a`**, pesan `refactor(labels): hapus facade tak terpakai agar jalur impor tidak ambigu.`, **exit 0**. Hash/pesan, stat, name-status, whitespace dan status pascacommit diverifikasi melalui Git; hanya tiga file labels masuk (171 insertions / 8 deletions), index kosong. `.gitignore` modified dan `docs/refactor-backlog.md` untracked adalah pekerjaan pengguna yang tetap tersisa dan tidak disertakan. Tidak ada push/PR/deploy. #12 tetap sebagian selesai dan domain berikutnya tidak dimulai otomatis.

#### Accounts #12 — cleanup facade selesai

**ACC-12-01 — Orchestrator → pengguna; committed dan terverifikasi di `e44671bafeebc7726b0379130e212faecdd7a971`.** Permintaan pengguna: “Lanjutkan refactor backlog #12 pada domain accounts sesuai handoff, hapus facade hanya jika tanpa konsumen, pertahankan perilaku dan UI, lalu buat satu commit khusus setelah verifikasi.” Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, baseline HEAD **`3d14e9623be20e8c11664cd26c2a42010e0a4a8a`**. Dependensi: audit konsumen dan baseline browser selesai sebelum facade dihapus; verifikasi final selesai sebelum staging/commit. Scope hanya penghapusan facade accounts, dua regresi dalam spec browser existing, dan handoff. Non-goals: pemindahan service/hook/UI, konsolidasi komponen, refactor file besar, perubahan behavior/security/CSS/API, auth, DB, dependensi/konfigurasi, domain lain, push/PR/deploy.

- **AC1 — hapus hanya tanpa konsumen:** audit resolusi modul TypeScript atas **414 file / 1.792 referensi modul** menemukan **nol importer** `src/features/accounts/index.ts` dan nol computed import, **exit 0**. Mencakup import/export, require dan dynamic import literal; pencarian source/config tidak menemukan konsumen atau loader dinamis. Facade hanya re-export `accountService` dan `balanceService`, **bukan implementasi duplikat**. Hanya facade ini dihapus, tanpa migrasi import atau staging awal.
- **AC2 — source/perilaku aktif dipertahankan:** `src/services/accountService.ts`, `src/services/balanceService.ts`, hooks, `src/components/accounts/*`, kedua halaman accounts, API dan seluruh konsumen canonical tidak diubah. Pemeriksaan blob Git atas **415 file tracked `src`/`app` selain target** membuktikan semuanya identik terhadap baseline HEAD, **exit 0**; facade tidak ada, canonical `src/features/auth/types/auth.types.ts` tetap ada. Perhitungan saldo, include-draft, reorder, event refresh, form submit, picker dan kontrak API asli dipertahankan.
- **AC3 — regresi desktop/mobile:** `e2e/icon-resolvers.spec.ts` menambah dua tes untuk viewport **1600×1000** dan **390×844**. Cakupan: urutan tiga akun aktif, show-archived dan archived tanpa reorder handle, default add form/type/color/amount/options/icon, nama kosong/whitespace/kurang dari tiga karakter, preset color dan preview, cancel/reset pada reopen, navigasi detail, balance empty state dan query `account_ids`, Records/query `account_id`, edit prefill/cancel, serta cancel delete tanpa mutasi. Fixture archived opt-in; fixture tes existing tetap sama. Semua API request ditangani lokal, request eksternal di-abort pada dua tes baru, dan assertion memastikan tidak ada pageerror atau request non-GET.
- Baseline sebelum penghapusan: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 ACCOUNTS_CAPTURE=baseline NODE_OPTIONS='--use-system-ca' npm run test:e2e -- e2e/icon-resolvers.spec.ts e2e/storage-preferences.spec.ts --grep 'account' --workers=1`: **4/4 lulus, exit 0**. Termasuk dua regresi baru, existing icon/picker, dan persistensi draft preference. Run pertama dua tes baru gagal karena locator menganggap nama akun sebagai heading; source/snapshot menunjukkan nama adalah `div`. Hanya locator tes diperbaiki menjadi exact text, tanpa perubahan aplikasi atau timeout; baseline ulang lulus.
- `npm run validate` baseline dan `git diff --check` **lulus, exit 0**. Final `npm run validate && npm test -- --runInBand --detectOpenHandles --silent`: TypeScript/ESLint **lulus**, **46 suites / 638 tes Jest lulus**, satu suite/sembilan tes auth DB opt-in skipped, **exit 0**; tidak ada laporan open handles. RunInBand bukan penutupan diagnosis default-parallel worker #23.
- Full Chromium final: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 ACCOUNTS_CAPTURE=final NODE_OPTIONS='--use-system-ca' npm run test:e2e -- --workers=1`: **46 lulus / satu auth DB opt-in skipped**, **47 tes ditemukan, exit 0**. Termasuk empat regresi accounts focused dan semua regresi existing; tidak ada kegagalan final. Warning DEP0205/Browserslist tidak ditangani dengan perubahan dependency/config.
- **AC4 — UI tetap:** delapan pasangan capture `D:/Project/FinanceApp/finance-web/node_modules/.cache/accounts-{desktop,mobile}-{list,add,detail,edit}-{baseline,final}.png` **byte-identical**, melalui perbandingan Buffer dan SHA-256, **exit 0**. Delapan baseline dibaca visual oleh Orchestrator; final diverifikasi identik. Clipping modal mobile dan indikator dev adalah kondisi baseline, bukan perubahan CSS atau klaim seluruh UI bebas masalah. Cache ignored tidak dikomit.
- Review aktual oleh Orchestrator: source canonical, diff, fixture opt-in, locator, assertion query/read-only, capture dan preservation audit diperiksa; `git diff --check` lulus. **Review independen tidak tersedia** karena roster memberRef Team tidak diberikan; tidak memakai identitas lama atau sarana delegasi pengganti. Ini bukan verdict Reviewer independen.
- Batasan/risiko: Chromium/dev server dengan API fixture, bukan integrasi CRUD/database nyata; sukses POST/PUT/DELETE, drag reorder, nonempty balance chart, pagination/bulk mutation, browser/locale lain, build produksi dan remote CI/deploy tidak diuji pada scope ini. Auth DB opt-in tidak dijalankan dan tidak ada migrasi/reset/seed. Source produk yang identik adalah bukti utama cleanup behavior-preserving; tes UI bukan jaminan seluruh alur produksi.
- **AC5 — satu commit khusus setelah verifikasi:** calon isi hanya `src/features/accounts/index.ts` deleted, `e2e/icon-resolvers.spec.ts` modified, dan `docs/refactor-backlog-handoff.md` modified. Ketiganya **unstaged** saat handoff disiapkan; index kosong. `.gitignore` modified dan `docs/refactor-backlog.md` untracked adalah perubahan awal pengguna dan tidak disertakan. Tidak ada blocker cleanup tersisa; izin commit sudah eksplisit pada permintaan accounts, bukan izin push/PR/deploy.
- Orchestrator memeriksa seluruh calon diff dan index, men-stage tiga path spesifik, lalu membuat tepat satu commit baru **`e44671bafeebc7726b0379130e212faecdd7a971`**, pesan `refactor(accounts): hapus facade tak terpakai agar jalur impor tidak ambigu`, **exit 0**. Pascacommit, hash/pesan/branch, stat, name-status, diff source dan whitespace diverifikasi melalui Git; hanya tiga file scope accounts masuk (**124 insertions / 15 deletions**), working diff target dan index kosong. `.gitignore` modified serta `docs/refactor-backlog.md` untracked tetap tersisa dan tidak disertakan. Tidak ada push/PR/deploy. #12 tetap **sebagian selesai**; domain lain menunggu permintaan pengguna.

#### Budgets #12 — cleanup facade selesai

**BUD-12-01 — Orchestrator → pengguna; committed dan terverifikasi di `0de2eb5f176a8137bcd74a55ff218df4a92ec06c`.** Permintaan pengguna: “Lanjutkan refactor backlog #12 pada domain budgets sesuai handoff, hapus facade hanya jika tanpa konsumen, pertahankan perilaku dan UI, lalu buat satu commit khusus setelah verifikasi.” Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, baseline HEAD **`e44671bafeebc7726b0379130e212faecdd7a971`**. Dependensi: audit konsumen dan baseline browser selesai sebelum facade dihapus; seluruh verifikasi final selesai sebelum staging/commit. Scope hanya facade budgets, dua regresi pada spec browser existing, dan pembaruan handoff. Non-goals: refactor struktural halaman/komponen, pemindahan service/helper, perubahan behavior/security/CSS/API, auth, database, konfigurasi/dependensi, domain lain, push/PR/deploy.

- **AC1 — hapus hanya tanpa konsumen:** audit AST dan resolusi modul TypeScript atas **413 file / 1.790 referensi modul** menemukan **nol importer** `src/features/budgets/index.ts` dan nol computed import, **exit 0**, saat facade masih ada. Import/export, import-equals, require dan dynamic import literal diperiksa; pencarian source/config tidak menemukan konsumen atau loader dinamis. Facade hanya re-export `budgetService`, **bukan implementasi duplikat**. Hanya facade ini dihapus, tanpa migrasi import konsumen atau staging awal.
- **AC2 — source/perilaku aktif tetap:** canonical `src/services/budgetService.ts`, helper `src/lib/budgets/{budgetCalculations,budgetQueryParams}.ts`, halaman budgets, komponen, hook, API dan semua konsumen tidak diubah. Pemeriksaan blob Git atas **414 file tracked `src`/`app` selain target** membuktikan semuanya identik terhadap baseline, **exit 0**, sebelum dan sesudah penghapusan; facade sekarang tidak ada, canonical auth types tetap ada. Nilai bulanan/tahunan, roll-up parent, proyeksi, query filter dan perilaku modal asli dipertahankan.
- **AC3 — karakterisasi/regresi desktop/mobile:** `e2e/icon-resolvers.spec.ts` menambah dua tes pada viewport **1600×1000** dan **390×844**. Cakupan: grouped/flat, expand/collapse, child search, case-insensitive/raw whitespace/no results, sorting ASC/DESC, persentase dan kategori tanpa budget, query month/year/drafts, konfigurasi prefill empat amount, query history kategori dan rata-rata 3/6 bulan, validasi annual versus monthly, auto-fill annual ×12, cancel/reopen, Show Projections, Only drafts/reset, dan offcanvas mobile. Desktop juga memastikan table grid dapat dibuka lalu kembali ke list; bukan pengujian edit cell/persistensi table.
- Fixture budgets dan kategori nol opt-in hanya pada dua tes baru; fixture tes existing tetap sama. Waktu Date di-pin tanpa membekukan timer. Semua API request, termasuk unknown, ditangani lokal; request eksternal pada dua tes baru di-abort. Assertion memastikan tidak ada pageerror atau request non-GET. Tidak ada login nyata, CRUD sukses atau database write.
- Baseline focused sebelum penghapusan: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 BUDGETS_CAPTURE=baseline NODE_OPTIONS='--use-system-ca' npm run test:e2e -- e2e/icon-resolvers.spec.ts --grep 'budget' --workers=1`: **3/3 lulus, exit 0**, termasuk existing icon list/table dan dua tes baru. Run pertama 1/3 lulus karena locator memilih amount responsif tersembunyi dan ekspektasi reopen modal salah; run kedua 1/3 karena summary responsif duplikat. Source dan snapshot membuktikan kedua layout ada sekaligus dan modal tetap mounted dengan effect hanya pada category ID. Locator di-scope ke layout aktif dan karakterisasi disesuaikan dengan quirk asli; aplikasi/CSS/timeout tidak diubah.
- Quirk sengaja dipertahankan: setelah amount monthly diubah menjadi `999` lalu Cancel, reopen kategori yang sama tetap menampilkan nilai unsaved `999`; tidak ada PUT. Reset all filters mengembalikan drafts ke exclude tetapi tidak mereset toggle proyeksi yang independen. Search dengan whitespace mentah tidak di-trim. Ini bukan bugfix perilaku.
- `npm run validate` baseline dan `git diff --check` **lulus, exit 0**. Final `npm run validate && npm test -- --runInBand --detectOpenHandles --silent`: TypeScript/ESLint **lulus**, **46 suites / 638 tes Jest lulus**, satu suite/sembilan tes auth DB opt-in skipped, **exit 0**; tidak ada laporan open handles. Termasuk suite helper budgetCalculations existing. RunInBand bukan penutupan diagnosis default-parallel worker #23.
- Full Chromium final: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 BUDGETS_CAPTURE=final NODE_OPTIONS='--use-system-ca' npm run test:e2e -- --workers=1`: **48 lulus / satu auth DB opt-in skipped**, **49 tes ditemukan, exit 0**. Termasuk tiga tes budgets dan seluruh regresi existing. Tidak ada test failure final; warning DEP0205/Browserslist tidak diperbaiki dengan perubahan dependency/config.
- **AC4 — UI:** delapan pasangan `D:/Project/FinanceApp/finance-web/node_modules/.cache/budgets-{desktop,mobile}-{list,flat,config,filters}-{baseline,final}.png` dibandingkan melalui Buffer dan SHA-256. **Enam pasangan list/flat/config byte-identical**. Comparator all-byte-equal exit 1 karena dua filter tidak byte-identical; pemeriksaan decoder RGBA **exit 0** membuktikan dimensi tetap, masing-masing hanya **13 piksel** berbeda pada x=16–21/y=549–584, **selisih kanal maksimal 2** di sudut border kontrol drafts. Desktop 358×896, mobile 389×739; tidak ada piksel lain berubah. Delapan baseline dan kedua final yang berbeda dibaca visual oleh Orchestrator: konten, layout, nilai dan status toggle sama. Perbedaan rasterisasi border kecil dicatat, tidak disembunyikan dengan perubahan source/CSS atau klaim semua capture identik. Clipping modal mobile dan indikator Next dev adalah kondisi baseline. Capture cache ignored tidak dikomit.
- Review aktual oleh Orchestrator: source canonical, fixture opt-in, locator, assertion read-only/query, capture, preservation audit dan seluruh diff diperiksa; `git diff --check` lulus, exit 0. Tidak ada blocker cleanup atau kegagalan tes final tersisa. **Review independen tidak tersedia** karena roster memberRef Team tidak diberikan; tidak memakai identitas lama atau sarana delegasi pengganti. Ini bukan verdict Reviewer independen.
- Batasan/risiko: Chromium/dev server dengan API fixture, bukan integrasi CRUD/database nyata; sukses PUT/DELETE, edit/persistensi table cell, transaction drilldown, seluruh kombinasi filter akun/label/periode, browser/locale lain, build produksi atau remote CI/deploy tidak diuji pada scope ini. Auth DB opt-in tidak dijalankan dan tidak ada migrasi/reset/seed. Source produk yang identik adalah bukti utama cleanup behavior-preserving; tes UI bukan jaminan seluruh alur produksi.
- **AC5 — satu commit khusus setelah verifikasi:** calon isi hanya `src/features/budgets/index.ts` deleted, `e2e/icon-resolvers.spec.ts` modified, dan `docs/refactor-backlog-handoff.md` modified. Ketiganya **unstaged**, index kosong pada pemeriksaan awal final. `.gitignore` modified dan `docs/refactor-backlog.md` untracked adalah pekerjaan awal pengguna dan tidak disertakan. Izin satu commit sudah eksplisit; verifikasi browser/UI dan review aktual selesai. Tidak ada push/PR/deploy.
- Orchestrator memeriksa seluruh calon diff/index, men-stage tiga path spesifik, dan membuat tepat satu commit baru **`0de2eb5f176a8137bcd74a55ff218df4a92ec06c`**, pesan `refactor(budgets): hapus facade tak terpakai agar jalur impor tidak ambigu`, **exit 0**. Hash/pesan/parent/branch, stat, name-status, source diff, whitespace dan status pascacommit diverifikasi melalui Git; hanya tiga file budgets masuk (**154 insertions / 13 deletions**), index dan working diff target kosong. `.gitignore` modified serta `docs/refactor-backlog.md` untracked milik pengguna tetap tersisa. Tidak ada push/PR/deploy. #12 tetap **sebagian selesai** dan domain lain tidak dimulai otomatis.

#### Analytics #12 — cleanup facade selesai

**ANA-12-01 — Orchestrator → pengguna; committed dan terverifikasi di `9b82a7f0263daf6379b5c0505ebbd32031799f62`.** Pengguna meminta cleanup domain analytics sesuai handoff, hapus facade hanya jika tanpa konsumen, pertahankan perilaku/UI, dan satu commit khusus setelah verifikasi. Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, baseline HEAD **`0de2eb5f176a8137bcd74a55ff218df4a92ec06c`**. Dependensi: audit importer dan baseline browser sebelum penghapusan; verifikasi final serta review diff sebelum staging/commit. Scope hanya facade analytics, regresi pada spec browser existing, dan handoff. Non-goals: refactor komponen/halaman besar, perubahan perhitungan/service/hook/UI/CSS/API/security/auth/database, domain lain, konfigurasi/dependensi, push/PR/deploy.

- **AC1 — hapus hanya tanpa konsumen:** audit AST dan resolusi modul TypeScript atas **412 file / 1.789 referensi modul** menemukan **nol importer** `src/features/analytics/index.ts` dan nol computed import, **exit 0**, dengan facade masih ada. Import/export, import-equals, require dan dynamic import literal diperiksa. Pencarian source/config hanya menemukan JSDoc facade sendiri, tanpa konsumen atau loader dinamis. Facade hanya re-export `analyticsService`, bukan implementasi duplikat.
- **AC2 — source aktif dipertahankan:** canonical `src/services/analyticsService.ts`, `useIncomeExpenseData`, helper analytics, halaman analytics/dashboard/account detail, komponen, API, CSS dan seluruh konsumen tidak diubah. Audit blob Git atas **413 file tracked `src`/`app` selain target** menunjukkan semuanya identik terhadap baseline, **exit 0**, sebelum dan sesudah penghapusan. Canonical auth types tetap ada. Hanya facade dihapus setelah baseline lulus, dengan pemeriksaan isi persis sebelum deletion; tidak ada migrasi import atau staging. Pencarian ulang source/config tidak menemukan referensi facade analytics atau loader dinamis.
- **AC3 — regresi desktop/mobile:** dua tes shell analytics ditambah dalam `e2e/incomes-expenses-report.spec.ts`, viewport **1600×1000** dan **390×844**. Mencakup invalid-tab fallback, query periode/drafts/default tanpa account filter, Only drafts/reset, hide/reopen sidebar desktop, mobile offcanvas/Show Result, navigasi Balance Trend lalu kembali ke income-expense, serta mempertahankan query URL lain. Enam regresi report existing tetap: expand/collapse, averages/signed percentages, drilldown query, sticky/overflow, silent refresh, sorting/search desktop/mobile, loading dan failure. Fixture balance kosong hanya opt-in pada dua tes baru; fixture existing tidak diubah.
- Semua API request pada spec ditangani lokal termasuk unknown, service workers diblokir. Dua tes baru mem-pin Date tanpa membekukan timer, meng-abort request eksternal, dan memastikan nol pageerror/request non-GET. Tidak ada login nyata atau database write. Capture opt-in `ANALYTICS_CAPTURE`; capture report existing memakai `REPORT_CAPTURE` agar artefak scope lama tidak ditimpa.
- Baseline sebelum penghapusan: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 REPORT_CAPTURE=analytics-baseline ANALYTICS_CAPTURE=baseline NODE_OPTIONS='--use-system-ca' npm run test:e2e -- e2e/incomes-expenses-report.spec.ts --workers=1`: **8/8 lulus, exit 0**, termasuk dua tes shell baru dan enam tes report existing. `npm run validate && git diff --check` baseline **lulus, exit 0**. Tidak ada kegagalan baseline atau perubahan produk/timeout untuk meluluskan tes.
- Final `npm run validate && npm test -- --runInBand --detectOpenHandles --silent`: TypeScript/ESLint **lulus**, **46 suites / 638 tes Jest lulus**, satu suite/sembilan tes auth DB opt-in skipped, **exit 0**; tidak ada laporan open handles. RunInBand bukan penutupan backlog worker #23. Termasuk helper report dan analytics API filters existing.
- Full Chromium final: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 REPORT_CAPTURE=analytics-final ANALYTICS_CAPTURE=final NODE_OPTIONS='--use-system-ca' npm run test:e2e -- --workers=1`: **50 lulus / satu auth DB opt-in skipped**, **51 tes ditemukan, exit 0**. Delapan regresi analytics/report dan seluruh regresi existing lulus. Tidak ada test failure final; warning DEP0205/Browserslist tidak diperbaiki dengan perubahan dependency/config.
- **AC4 — UI:** delapan pasangan capture `D:/Project/FinanceApp/finance-web/node_modules/.cache/analytics-{desktop,mobile}-{report,filters,balance}-{baseline,final}.png` dan `incomes-expenses-{desktop,mobile}-analytics-{baseline,final}.png` dibandingkan dengan Buffer/SHA-256. **Tujuh pasangan byte-identical**; comparator all-byte-equal **exit 1** karena `analytics-mobile-filters` berbeda. Decoder RGBA dan klasifikasi regional **exit 0**: dimensi tetap **389×739**, **6.600 piksel** berbeda, terdiri dari **1.291** pada header/overlay y=0–28, **5.262** pada footer/indikator dev y=710–738, dan **47** sudut border drafts y=545–550/577–582 dengan selisih kanal maksimal **2**. Tidak ada piksel lain berubah. Delapan baseline serta final mobile filter dibaca visual: pilihan, teks, nilai dan posisi konten filter lainnya sama; header/footer terklip/ter-overlay berbeda dalam capture elemen sticky di dalam Offcanvas scrollable. Source panel memiliki sticky top 85px/height calc(100vh - 105px), Offcanvas.Body overflow auto dan footer terpisah; semuanya identik baseline. Penyebab timing/scroll capture spesifik belum dipastikan, sehingga tidak diklaim seluruh delapan capture identik. Perbedaan capture ini bukan blocker cleanup facade tanpa importer; tidak mengubah CSS, menyembunyikan area, atau mengulang capture sampai cocok. Header aplikasi yang menimpa bagian report dan indikator Next dev adalah kondisi baseline. Cache ignored tidak menjadi isi commit.
- Review aktual Orchestrator: source canonical, AST/resolusi importer, seluruh diff, fixture opt-in, query/read-only assertions, preservation dan capture diperiksa. Pemeriksaan mekanis membuktikan seluruh enam tes report existing mulai `openReport` **identik baseline**, exit 0; `git diff --check` lulus, exit 0. Tidak ada blocker dalam scope cleanup. **Review independen tidak tersedia** karena roster memberRef Team tidak diberikan; bukan verdict Reviewer independen dan tidak memakai sarana delegasi pengganti.
- Batasan: Chromium/dev server dengan API fixture, bukan integrasi database atau seluruh analytics chart/data/filter/locale/browser. Balance memakai data kosong, bukan validasi chart nonempty; Cash Flow/Advanced Charts/AI tidak diberi tes browser baru. Build produksi, remote CI/deploy dan auth DB opt-in tidak dijalankan. Tidak ada izin migrasi/reset/seed.
- **AC5 — satu commit setelah verifikasi:** calon isi hanya `src/features/analytics/index.ts` deleted, `e2e/incomes-expenses-report.spec.ts` modified dan `docs/refactor-backlog-handoff.md` modified. `.gitignore` modified dan `docs/refactor-backlog.md` untracked adalah pekerjaan pengguna yang dikecualikan dari commit ini. Pada pemeriksaan terakhir sebelum commit, seluruh perubahan task unstaged dan index kosong. Izin satu commit eksplisit, bukan izin push/PR/deploy. Verifikasi final browser/Jest/UI dan review aktual selesai untuk scope cleanup.
- Commit aktual: tepat satu commit baru **`9b82a7f0263daf6379b5c0505ebbd32031799f62`** dibuat dengan pesan `refactor(analytics): hapus facade tak terpakai agar jalur impor tidak ambigu`, parent `0de2eb5f176a8137bcd74a55ff218df4a92ec06c`. Isi commit tepat tiga file sesuai AC5. Sesi yang membuat commit terputus sebelum melaporkan hasil, sehingga konfirmasi dilakukan pada sesi 2026-12-22 melalui Git: `git show --stat`, diff penghapusan facade, `git diff 9b82a7f -- <tiga path>` kosong (commit identik dengan working tree), dan `git diff --check 0de2eb5 9b82a7f` bersih, semuanya **exit 0**. `npm run validate` dijalankan ulang pada kondisi ini dan **lulus, exit 0**. Jest dan Chromium **tidak dijalankan ulang** setelah commit; hasil 638/50 berasal dari verifikasi sebelum commit atas isi yang sama. Tidak ada amend, push, PR, atau deploy.
- Langkah berikutnya: #12 tetap **sebagian selesai**; domain berikutnya tidak dimulai otomatis dan memerlukan permintaan pengguna.

#### Transactions #12 — cleanup facade selesai

**TRX-12-01 — Orchestrator → pengguna; committed dan terverifikasi di `f0b12d6903ba144f49ce975e506ca94ecae38beb`.** Pengguna menyetujui rekomendasi cleanup domain transactions (“setuju”): audit importer, hapus facade hanya jika tanpa konsumen, tambahkan regresi desktop/mobile, verifikasi, dan perbarui handoff. Persetujuan implementasi bukan izin commit. Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, baseline HEAD **`2d2c501614730c5c4de28663948d628fc9882651`**, working tree bersih saat mulai. Scope hanya facade transactions, regresi pada spec browser existing, dan handoff. Non-goals: perubahan service/hook/halaman/komponen/CSS/API/security/auth/database, domain lain, konfigurasi/dependensi, push/PR/deploy.

- **Delegasi tim tidak tersedia:** permintaan delegasi ke Researcher dan Implementer ditolak host dengan `TEAM_STAGE_UNAVAILABLE`, dan sarana pengusulan stage tidak tersedia pada sesi ini. Orchestrator mengerjakan scope ini langsung. **Review independen tidak dijalankan**; pemeriksaan source, diff, tes, dan capture dilakukan oleh pihak yang sama yang membuat perubahan.
- **AC1 — hapus hanya tanpa konsumen:** audit AST dan resolusi modul TypeScript 5.9.3 (skrip di direktori temp, di luar repo) atas **412 file / 1.788 referensi modul** di `src`, `app`, `e2e`, `scripts`, dan konfigurasi root menemukan **nol importer** `src/features/transactions/index.ts` dan **nol argumen import/require non-literal**, **exit 0**. Import/export declaration, import type, `require`, dan dynamic import literal diperiksa. Alias `@/*` di `tsconfig.json` dan `moduleNameMapper` Jest hanya memetakan `@/` ke `src/`; tidak ada alias lain ke file tersebut. Pencarian teks hanya menemukan JSDoc facade sendiri dan metadata di `.qoder` yang di-ignore. Facade berisi tiga `export *` ke `@/services/transactionService`, `@/hooks/useTransactionData`, dan `@/hooks/useTransactionForm`; **bukan implementasi duplikat**.
- **AC2 — source aktif dipertahankan:** blob facade identik dengan baseline sebelum dihapus (`a170659`), lalu file dihapus tanpa migrasi import atau staging. Pemeriksaan blob Git atas **412 file tracked `src`/`app` selain facade** menunjukkan semuanya identik dengan baseline, **exit 0**. `src/services/transactionService.ts`, kedua hook, dan canonical `src/features/auth/types/auth.types.ts` tetap ada. Pencarian ulang source/config setelah penghapusan tidak menemukan referensi facade. Direktori `src/features/transactions/{hooks,services,types}` adalah direktori kosong sisa lama yang tidak dilacak Git.
- **AC3 — regresi desktop/mobile:** dua tes shell ditambahkan di akhir `e2e/saved-filters-manager.spec.ts` (spec ini dipilih karena sudah membuka `/transactions` dengan API tiruan lokal dan memiliki pola offcanvas mobile): desktop viewport **1600×1000** dan mobile **390×844**. Mencakup filter selector, tombol simpan terlihat, toggle mobile tersembunyi di desktop, reset filter, offcanvas mobile buka/tutup lewat Toggle Filters/Show Result, request GET `/api/v1/transactions`, nol request non-GET, nol mutasi, dan nol pageerror. Request ke host selain `127.0.0.1` di-abort. Spec berubah dalam **satu hunk, 48 baris ditambah, nol dihapus**; 434 baris pertama (enam tes existing) **identik dengan baseline**, `cmp` exit 0. Fixture existing tidak diubah; data akun/transaksi memakai respons kosong dari fixture existing.
- Baseline sebelum penghapusan: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 TRANSACTIONS_CAPTURE=baseline NODE_OPTIONS='--use-system-ca' npm run test:e2e -- e2e/saved-filters-manager.spec.ts --grep 'transactions shell' --workers=1`: **2/2 lulus, exit 0**.
- Setelah penghapusan, `npm run validate`: TypeScript/ESLint **lulus, exit 0**. `npm test -- --runInBand --detectOpenHandles --silent`: **637 lulus, 1 gagal, 9 dilewati; 46 dari 47 suite dijalankan; exit 1**. Tidak ada laporan open handles.
- **Kegagalan Jest ada di luar scope:** `src/lib/auth/__tests__/jwt.test.ts` › “issues access and refresh tokens with unique jti claims and matching expiry” gagal dengan `TokenExpiredError: Access token has expired`, dan gagal juga saat dijalankan sendiri. Tes itu (dari commit `b76c49a`, tidak diubah oleh scope ini) membuat token dengan `now` terkunci `2026-12-21T00:00:00.000Z` dan masa berlaku 24 jam, sedangkan `verifyAccessToken` memakai jam nyata; pada `2026-12-22T00:53Z` token sudah kedaluwarsa. Diff scope ini hanya menyentuh spec e2e dan facade yang tidak diimpor siapa pun, jadi kegagalan ini bukan regresi dari perubahan ini, tetapi **belum diperbaiki** dan memerlukan keputusan pengguna sebagai scope terpisah. Perbandingan dengan sesi sebelumnya: 638 lulus pada `2026-12-21T23:4xZ`, sebelum token kedaluwarsa.
- Full Chromium final: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 TRANSACTIONS_CAPTURE=final NODE_OPTIONS='--use-system-ca' npm run test:e2e -- --workers=1`: **52 lulus / 1 auth DB opt-in dilewati, 53 ditemukan, exit 0** (sebelumnya 50 lulus; dua tes shell baru).
- **AC4 — UI:** `node_modules/.cache/transactions-shell-{desktop,mobile}-{baseline,final}.png` **identik byte per byte**: desktop SHA-256 `3b661ab5…6169f` dan mobile `2f9803c3…6b15` sama pada baseline dan final, `cmp` exit 0. Keempat capture dibaca visual: halaman Transactions dengan “0 Records”, sidebar filter desktop, dan offcanvas Filters mobile. Label periode “This month” bergantung pada tanggal; capture diambil pada hari yang sama.
- `git diff --check` **lulus, exit 0**. Warning DEP0205/Browserslist dan peringatan line-ending Git tidak diperbaiki dengan perubahan konfigurasi.
- Batasan: Chromium/dev server dengan API fixture dan data kosong, bukan integrasi database, daftar transaksi berisi data, formulir transaksi, transfer, atau seluruh browser/locale. Build produksi, remote CI/deploy, dan auth DB opt-in tidak dijalankan. Tidak ada review independen.
- **AC5 — satu commit setelah verifikasi:** `src/features/transactions/index.ts` deleted, `e2e/saved-filters-manager.spec.ts` modified, `docs/refactor-backlog-handoff.md` modified. Setelah menerima hasil verifikasi beserta laporan kegagalan `jwt.test.ts` yang tidak terkait, pengguna meminta commit (“commit”); izin ini hanya mencakup tiga file di atas. Bukan izin push/PR/deploy, dan bukan izin mengubah atau memperbaiki `jwt.test.ts`.
- Commit aktual: tepat satu commit baru **`f0b12d6903ba144f49ce975e506ca94ecae38beb`** dibuat dengan pesan `refactor(transactions): hapus facade tak terpakai agar jalur impor tidak ambigu`, parent `2d2c501614730c5c4de28663948d628fc9882651`; isi tepat tiga file sesuai AC5 dan `git status` bersih setelahnya. Tes tidak dijalankan ulang untuk commit karena hanya handoff yang berubah setelah verifikasi. `jwt.test.ts` tidak disentuh oleh commit ini; perbaikannya ada di bagian 10. Domain berikutnya (debts, transfers, auth) tidak dimulai otomatis.

#### Debts #12 — cleanup facade selesai

**DBT-12-01 — Orchestrator → pengguna; committed dan terverifikasi di `1125b1a78d5624398c8cdbd61636f1006b238c95`.** Urutan scope disepakati pengguna: perbaikan `jwt.test.ts` (bagian 10), lalu cleanup domain debts, lalu perbaikan `refreshSession.test.ts` sebagai scope ketiga. Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, HEAD `f0b12d6903ba144f49ce975e506ca94ecae38beb` dengan perubahan scope `jwt.test.ts` yang belum di-commit di working tree. Scope hanya facade debts, spec browser baru untuk shell `/debts`, dan handoff. Non-goals: perubahan service/halaman/komponen/CSS/API/security/auth/database, domain lain (transfers, auth), konfigurasi/dependensi, push/PR/deploy.

- Delegasi tim tidak tersedia (`TEAM_STAGE_UNAVAILABLE`); Orchestrator mengerjakan langsung dan **review independen tidak dijalankan**.
- **AC1 — hapus hanya tanpa konsumen:** audit AST dan resolusi modul TypeScript 5.9.3 atas **411 file / 1.785 referensi modul** menemukan **nol importer** `src/features/debts/index.ts` dan **nol argumen import/require non-literal**, **exit 0**. Facade hanya berisi `export * from '@/services/debtService'`; **bukan implementasi duplikat**. Blob facade identik dengan baseline (`0059a86`) sebelum dihapus tanpa migrasi import atau staging. Pencarian ulang source/config setelah penghapusan tidak menemukan referensi facade; direktori `hooks`, `services`, `types` di bawahnya adalah direktori kosong yang tidak dilacak Git.
- **AC2 — source aktif dipertahankan:** pemeriksaan blob Git atas file tracked `src`/`app` selain facade hanya menemukan satu selisih, yaitu `src/lib/auth/__tests__/jwt.test.ts` milik scope JKT-01 yang memang belum di-commit; **410 file lainnya identik** dengan HEAD. `src/services/debtService.ts` dan canonical `src/features/auth/types/auth.types.ts` tetap ada.
- **AC3 — regresi desktop/mobile:** belum ada spec yang membuka `/debts`, sehingga dibuat **`e2e/debts-shell.spec.ts`** dengan API tiruan baca-saja (daftar kosong; `auth/me` dan `user/settings` berbentuk objek; endpoint lain `[]`). Dua tes: desktop **1600×1000** (sidebar terlihat, pencarian counterparty, tombol toggle mobile tersembunyi, keadaan kosong Credit terlihat dan Debit tersembunyi, header “0 records” dan “Total: Rp 0”, pindah tab Debit membalik keadaan kosong) dan mobile **390×844** (judul mobile, sidebar desktop tersembunyi, offcanvas Filters buka lewat Toggle Filters dan tutup lewat tombol Close). Keduanya memastikan request GET `/api/v1/debts`, nol request non-GET, nol pageerror; request ke host selain `127.0.0.1` di-abort. Spec dan tes existing tidak diubah.
- Baseline sebelum penghapusan: `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 DEBTS_CAPTURE=baseline NODE_OPTIONS='--use-system-ca' npm run test:e2e -- e2e/debts-shell.spec.ts --workers=1`: **2/2 lulus, exit 0**.
- Setelah penghapusan: `npm run validate` **lulus, exit 0**; `npm test -- --runInBand --detectOpenHandles --silent` **638 lulus, 9 dilewati, exit 0** (termasuk perbaikan JKT-01 yang ada di working tree); full Chromium dengan `DEBTS_CAPTURE=final` **54 lulus / 1 auth DB opt-in dilewati, 55 ditemukan, exit 0**.
- **AC4 — UI:** `node_modules/.cache/debts-shell-{desktop,mobile}-{baseline,final}.png` **identik byte per byte** (`cmp` exit 0 untuk keduanya). Keempat capture dibaca visual: halaman Debts dengan tab Debit aktif dan keadaan kosong “No debits found” di desktop, serta offcanvas Filters di mobile.
- Batasan: data kosong, bukan kartu utang berisi data, alur tambah/edit/hapus/repay, daftar berisi data, atau integrasi database. Build produksi, remote CI/deploy, dan auth DB opt-in tidak dijalankan. Tidak ada review independen.
- **AC5 — satu commit terpisah:** pengguna mengizinkan dua commit terpisah (“setuju”). Bagian handoff milik scope ini dipisahkan dari JKT-01 memakai salinan isi handoff per scope, bukan pemisahan interaktif. Commit **`1125b1a78d5624398c8cdbd61636f1006b238c95`** dibuat dengan pesan `refactor(debts): hapus facade tak terpakai agar jalur impor tidak ambigu`, parent `19585d28f01f507ffc4afca560b96e02a957dadd`, berisi tepat tiga file (`src/features/debts/index.ts` deleted, `e2e/debts-shell.spec.ts` new, handoff modified). Tes tidak dijalankan ulang untuk commit karena hanya handoff yang berubah setelah verifikasi. Tidak ada push.

#### Transfers #12 — cleanup facade terverifikasi tanpa staging atau commit

**TRF-12-01 — Implementer → Orchestrator → pengguna; terverifikasi.** Pengguna meminta penghapusan facade hanya jika tanpa konsumen, preservasi perilaku/UI, serta verifikasi final dan handoff tanpa staging atau commit. Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, baseline HEAD **`76edb1a70b765949849f0b407937f8d02fb6ece3`**, working tree bersih dan index kosong saat mulai. Scope hanya facade transfers, spec browser baru untuk shell `/transfers`, dan handoff. Non-goals: pengisian handler `handleAddTransfer` yang kosong, perubahan service/modal/halaman/komponen/CSS/API/auth/database, domain auth, konfigurasi/dependensi, staging/commit/push/PR/deploy.

- **Audit sebelum penghapusan (dua pihak, metode berbeda):** Researcher (TRF-12-AUD, read-only) memindai AST atas **402 file proyek / 1.768 specifier** dengan `ts.resolveModuleName`: **nol importer** `src/features/transfers/index.ts`, nol loader non-literal. Orchestrator memeriksa silang import/export/import-equals/import-type/require/dynamic import pada program TypeScript: **403 file / 1.790 referensi**, nol importer, nol computed loader. Cakupan pemindaian berbeda; keduanya tidak menemukan konsumen di repo. Konsumen di luar repo tidak diperiksa. Implementer mengulang pencarian teks source/config sebelum penghapusan: hanya JSDoc facade sendiri yang menyebut `features/transfers`; tidak ada `require.context`/`import.meta.glob`. Konsumen canonical `transferService` satu-satunya adalah `src/components/transactions/GlobalTransactionModal.tsx` (impor langsung `@/services/transferService`), bukan melalui facade.
- Facade hanya berisi JSDoc empat baris dan `export * from '@/services/transferService'`; **bukan implementasi duplikat**. Blob facade identik dengan baseline (`81faee4d`) sebelum dihapus tanpa migrasi import atau staging. Direktori kosong `services/` dan `types/` di bawahnya tidak dilacak Git dan tidak disentuh.
- **Regresi desktop/mobile:** belum ada spec yang membuka `/transfers`, sehingga dibuat **`e2e/transfers-shell.spec.ts`** dengan API tiruan baca-saja (`auth/me` dan `user/settings` berbentuk objek; endpoint lain `[]`). Dua tes pada viewport **1600×1000** dan **390×844**: judul h1 “Transfers”, deskripsi “Move money between your accounts”, empty state “No transfers yet” beserta deskripsinya, tepat satu tombol “New Transfer” dan satu “Create Transfer”. Klik kedua tombol mempertahankan no-op: URL tidak berubah, tidak ada `.modal.show`/`.offcanvas.show`/Swal/`[role="dialog"]`, jumlah request API tidak bertambah, dan empty state tetap terlihat. Spec juga memastikan GET `/api/v1/auth/me` terjadi, nol request non-GET pada `/api/**`, nol pageerror; request ke host selain `127.0.0.1` di-abort dan service worker diblokir. Spec existing tidak diubah (identik baseline).
- **Baseline sebelum penghapusan:** Implementer melaporkan **2/2 lulus** dengan `TRANSFERS_CAPTURE=baseline` untuk `e2e/transfers-shell.spec.ts`. Capture baseline dibuat sebelum koreksi tipe callback `requestAnimationFrame` pada spec baru. Verifikasi final memakai spec yang sudah dikoreksi; baseline asli dipertahankan.
- **Review independen (TRF-12-REV):** Reviewer memeriksa penghapusan facade dan spec tanpa menemukan blocker kode. Saat review, hasil Chromium dan handoff belum lengkap. Orchestrator memeriksa keduanya setelah review. Penantian dua frame setelah klik sesuai untuk handler kosong saat ini, bukan jaminan untuk aksi asinkron di masa depan.
- **Verifikasi ulang Orchestrator:** `AUTH_DATABASE_TESTS=0 npm run validate` (TypeScript + ESLint) lulus; `AUTH_DATABASE_TESTS=0 npm test -- --runInBand --detectOpenHandles --silent` menghasilkan **46 suite lulus, 638 tes lulus, 9 dilewati**, tanpa laporan open handle. Keduanya exit 0.
- **Chromium penuh:** tanpa override base URL/origin, `MSYS_NO_PATHCONV=1 AUTH_DATABASE_TESTS=0 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3105 PLAYWRIGHT_BROWSERS_PATH=0 TRANSFERS_CAPTURE=verify NODE_OPTIONS='--use-system-ca' npm run test:e2e -- --project=chromium --workers=1` → **56 lulus termasuk kedua tes transfers, 1 dilewati, 0 gagal** (5,6 menit, exit 0). `node_modules/.cache/playwright-output/.last-run.json` mencatat `passed`, `failedTests: []`. Peringatan Node `DEP0205` tidak menggagalkan tes.
- **UI:** `node_modules/.cache/transfers-shell-{desktop,mobile}-{baseline,final,verify}.png` identik byte per byte untuk masing-masing viewport (`cmp` exit 0; SHA-256 desktop 1600×1000 `d4ce96d2…f7515e`, mobile 390×844 `8659b121…82e4df`). Pemeriksaan visual baseline dan `verify` menunjukkan header, empty state, kedua tombol dan indikator Next dev tetap sama. Keenam PNG diabaikan Git.
- **Preservasi dan diff:** `git ls-tree -r HEAD` dan `git hash-object --stdin-paths` mengonfirmasi **410/410** file tracked lain di `src`/`app` identik dengan HEAD, termasuk `src/services/transferService.ts` dan `src/features/auth/types/auth.types.ts`. `git diff --check` lulus. Spec untracked diperiksa terpisah dengan `git diff --no-index --check -- /dev/null e2e/transfers-shell.spec.ts` (exit 1 karena file baru, tanpa kesalahan whitespace). Git memperingatkan konversi LF ke CRLF.
- **Batasan:** `/transfers` masih placeholder. Tes shell memakai API tiruan dan tidak menguji `transferService`, CRUD transfer atau database. Tes auth DB opt-in dilewati di Jest dan Chromium. Build produksi dan CI jarak jauh tidak dijalankan.
- **Satu kandidat commit:** `src/features/transfers/index.ts` dihapus dan `docs/refactor-backlog-handoff.md` diubah (unstaged); `e2e/transfers-shell.spec.ts` baru (untracked). Tidak ada perubahan staged, commit, atau push untuk TRF-12-01. #12 tetap **sebagian selesai**.

### Icons #20 — selesai

Permintaan pengguna “lanjutkan” berikutnya diterapkan pada scope icons sesuai handoff. Duplikasi resolver dipusatkan pada file shared yang sudah ada, `src/utils/iconUtils.ts`; perubahan pada 11 konsumen terbatas pada import, penghapusan helper lokal, dan call-site. Tidak ada perubahan markup, style, lifecycle, API, konfigurasi, dependensi, atau database.

Kebijakan yang dipertahankan:

| Resolver bersama | Kontrak / konsumen |
| --- | --- |
| `getIconComponent(name, fallback = FaGift, preferredIcons = [])` | Preferred option dahulu, lalu namespace truthy + `typeof function`, lalu fallback. API lama tetap Gift; AccountForm memakai Wallet + lima `ICON_OPTIONS`, mempertahankan lookup dua tahap dan picker |
| `getAccountIconComponent` | Map literal 11 nama, plain lookup `map[name]` dengan fallback truthy-or Wallet; accounts list/detail. Tidak diperluas ke seluruh library atau ditambah hasOwn |
| `getDashboardAccountIconComponent` | Switch hanya Wallet/University/PiggyBank; semua nama lain menjadi Wallet, termasuk nama ikon valid dari domain lain |
| `getLegacyFaIconComponent(name, fallback = FaGift)` | Raw namespace lookup `icons[name]` dengan fallback truthy-or, tanpa typeof/hasOwn. BudgetListItem, budget-table formatters, CategoriesSection memakai Gift; BudgetAccountFilter memberikan Wallet eksplisit |
| `resolveFaIconComponent` | Falsy / bukan own key / bukan function menjadi undefined. TransactionsList dan RecordsList mempertahankan fallback render lama |
| `resolveLegacyFaIconComponent` | Falsy name menjadi undefined, selain itu raw namespace value tanpa validasi/fallback. Hook useTransactionData dan bentuk icon maps tetap |

- Konsumen: `src/components/accounts/AccountForm.tsx`, kedua page accounts, `DashboardAccountCards.tsx`, `BudgetListItem.tsx`, `budget-table/formatters.tsx`, `BudgetAccountFilter.tsx`, `CategoriesSection.tsx`, `TransactionsList.tsx`, `RecordsList.tsx`, dan `src/hooks/useTransactionData.ts`. Export publik `formatters.getIconComponent` dipertahankan sebagai wrapper.
- Canonical `src/utils/iconResolver.tsx` tetap **tidak berubah**: blob HEAD dan working tree sama, `9e278d68e11daeb1c8dd9b753a0a49ebf27f7f8f`. Allowlist/null serta seluruh konsumennya tidak digabung dengan resolver fallback non-null. Daftar dan filter picker AccountForm/CategoryForm/IconPicker, `getAllFaIconNames`, dan barrel `utils/index.ts` tidak diubah.
- Raw lookup/prototype quirks sengaja dipertahankan, termasuk truthy non-function serta `constructor`/`toString` pada plain lookup. Checked resolver tetap menolaknya; raw hook tetap dapat mengembalikan falsy own value seperti 0. Hardening input adalah scope behavior terpisah, bukan bagian konsolidasi ini.
- Dashboard AccountCard saat ini mengabaikan prop icon; refactor tidak menambahkan ikon ke desain tersebut. Ikon statis dan lookup picker yang masih langsung memakai FaIcons adalah penggunaan disengaja, bukan resolver duplikat yang tertinggal.

Tes dan perbaikan verifikasi:

- `src/utils/__tests__/iconUtils.test.ts`: **22 tes** (21 helper characterization + satu static-binding). Helper dibandingkan dengan referensi literal source lama untuk seluruh export library dan nama adversarial; mencakup map/fallback/non-function/prototype, raw versus checked, preferred-option priority, dan daftar picker. FaIconContext dimock untuk membuat uji eksklusi bermakna; installed package tidak mengekspor nama itu.
- Implementer mengonfirmasi baseline API lama 2/2, merah untuk export baru yang belum ada, lalu hijau 21/21. Orchestrator kemudian menemukan satu kesalahan wiring: BudgetAccountFilter alias raw helper tidak memberikan fallback Wallet, sehingga unknown name memakai Gift. Hanya call tersebut diperbaiki menjadi `getIconComponent(account.icon || 'FaWallet', FaWallet)`.
- Tes static-binding membaca AST TypeScript **call-site aktual**, memastikan alias raw helper dan argumen Wallet. Sebelum koreksi: 21 lulus / satu gagal (`Expected FaWallet, Received undefined`); sesudah koreksi: 22 lulus. Ini **bukan mounted React/browser test**. BudgetAccountFilter legacy saat ini tidak dipakai route; budgets page memakai BudgetFilterSidebar/AccountDropdown yang tidak diubah. Percobaan browser awal menunggu trigger legacy yang tidak ada, lalu cakupan tes disesuaikan berdasarkan source/snapshot, bukan mengubah UI atau timeout.
- `e2e/icon-resolvers.spec.ts`: **empat Chromium regression tests**. Budget list/table unknown category memakai Gift; accounts list/detail fixed-map versus custom form preview/picker; settings parent Gift dan expanded custom child; dashboard Recent Transactions serta RecordsList mempertahankan optional icon/fallback lama. SVG path `d` dibandingkan dengan render komponen react-icons asli, bukan shared resolver yang diuji. Seluruh API termasuk unknown di-intercept, service workers diblokir, semua request GET, tidak ada pageerror/login nyata/DB write.

Verifikasi final Orchestrator:

| Perintah / pemeriksaan | Hasil aktual |
| --- | --- |
| `npm run validate` | TypeScript + ESLint lulus, exit 0 |
| `npm test -- --runInBand --detectOpenHandles --silent` | 44 suites / 588 tests lulus; satu suite / sembilan auth DB opt-in tests dilewati, tanpa laporan open handles |
| `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3102 PLAYWRIGHT_BROWSERS_PATH=0 NODE_OPTIONS='--use-system-ca' npm run test:e2e -- --workers=1` | 20 lulus / satu auth DB test dilewati; termasuk empat icons tests dan seluruh regresi report/storage/smoke/auth transport |
| Diff + canonical blob | Whitespace bersih; hanya 12 file produk + dua file tes + handoff dalam scope; canonical resolver tidak berubah |
| Review independen | 0 temuan / tidak ada blocker; original dan source/diff aktual, wiring correction, tes dan consumer compatibility diperiksa. Reviewer menjalankan 22 tes, tsc dan scoped ESLint; browser/full-suite dijalankan Orchestrator |

Batasan: API fixture dan SVG geometry di Chromium lokal bukan bukti live database, seluruh browser/viewport, atau pixel-identical screenshots untuk semua kombinasi UI. BudgetAccountFilter legacy diuji static binding, bukan mount/browser. Lookup raw dan prototype quirks tetap ada. Build produksi, remote CI, deploy, dan diagnosis default-parallel worker #23 belum selesai. Peringatan DEP0205, data Browserslist lama, serta normalisasi LF/CRLF tidak menghalangi run. Tidak ada migrasi atau DB write pada scope ini.

Scope icons dan pembaruan handoff dikemas dalam commit `63b8e4d`, terpisah dari storage/report/auth. `.gitignore` dan `docs/refactor-backlog.md` milik pengguna tidak disertakan.

### CategoryDropdown #13 — selesai (505 → 287 baris)

Permintaan pengguna untuk melanjutkan backlog sesuai handoff diterapkan pada kandidat pertama, `src/components/FilterSidebar/CategoryDropdown.tsx`. Pendekatan tetap behavior-preserving: bukan penggantian komponen, redesign, atau refactor seluruh FilterSidebar.

- Parent sekarang **287 baris**. Props/defaults, coerce/caret icons, state, functional selection setter, memo/callback dependencies, refs ganda, click-outside dan reset-search effects, focus RAF/setTimeout, trigger serta floating wrapper tetap di parent. `useFloating` tetap offset 4, flip/shift padding 8, autoUpdate dan minWidth berbasis reference.
- `src/lib/filters/categoryDropdown.ts`: **185 baris**, sembilan helper murni untuk warna/parent/search/visibility/toggle/checked/indeterminate/select-all, serta tipe tree/colors. `src/lib/filters/__tests__/categoryDropdown.test.ts`: **33 tes** dengan referensi literal algoritma original, bukan mounted React tests.
- `src/components/FilterSidebar/category-dropdown/CategoryDropdownPanel.tsx`: **211 baris**, controlled fragment tanpa wrapper DOM, state, refs, atau floating logic baru. Isi original 365–500 sama setelah normalisasi indentasi; region trigger/floating original 301–364 juga sama. Tidak ada file non-test baru >400 baris.
- `CategoryDropdownItem.tsx`, `CategoryDropdown.css`, `FilterInputs.tsx`, `AnalyticsFilterSidebar.tsx`, dan `DashboardFilterModal.tsx` tidak berubah; Orchestrator membandingkan blob HEAD dengan hash working tree. Tidak ada perubahan API, auth, database, konfigurasi, atau dependensi.
- Quirk tetap: trim hanya empty-check, matching lowercase pada search mentah, search dari tree dan Set insertion order, parent direct-match menyembunyikan child, raw truthy whitespace memilih flat branch, checked parent di search tanpa isParent tetapi toggle memakai isParent, parent row expand versus checkbox partial-clear inline, child mewarisi warna/icon parent, select-all length-only, serta expanded state bertahan setelah close. Side effect focus di updater isOpen sengaja tidak diperbaiki.

Verifikasi final Orchestrator dan review:

| Perintah / pemeriksaan | Hasil aktual |
| --- | --- |
| `npm run validate` | TypeScript + ESLint lulus, exit 0 |
| `npm test -- --runInBand --detectOpenHandles --silent` | 45 suites / 621 tests lulus; satu suite / sembilan auth DB opt-in tests dilewati, tanpa laporan open handles |
| `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3102 PLAYWRIGHT_BROWSERS_PATH=0 CATEGORY_CAPTURE=final NODE_OPTIONS='--use-system-ca' npm run test:e2e -- e2e/category-dropdown.spec.ts --workers=1` | 4/4 Chromium lulus; baseline original juga 4/4 |
| Command Chromium yang sama tanpa CATEGORY_CAPTURE dan tanpa filter spec | Full suite: 24 lulus / satu auth DB test dilewati |
| Markup, hash, visual | Region panel/trigger ekuivalen; Item/CSS/consumers tidak berubah; screenshot desktop byte-identical, mobile hanya dua piksel berbeda (rincian di bawah) |
| Review independen | 0 temuan / tidak ada blocker; original penuh dan source/diff/tes aktual diperiksa. Reviewer menjalankan 33 helper tests, tsc, scoped ESLint; browser dan visual dilakukan Orchestrator |

`e2e/category-dropdown.spec.ts` memblokir service workers dan memenuhi semua `/api/**` secara lokal. Empat tes menguji parent expand/partial-clear, select-all dan query IDs, search/whitespace/asimetri/reset/focus, child icon/color, resize geometry, serta mobile offcanvas selection/Show Result. Semua request GET dan tidak ada pageerror; tanpa login/pengguna nyata atau DB write.

Baseline awal gagal dua tes karena asumsi harness: whitespace-only merender empat flat items, dan floating panel lama bisa menutupi Clear selection ketika terbuka. Hanya tes disesuaikan berdasarkan source/snapshot (clear saat panel tertutup), bukan product fix atau timeout increase. Implementer melaporkan red module-not-found sebelum helper, lalu 33/33 green; tiga ekspektasi fixture awal salah dan dikoreksi di tes, algoritma tetap sesuai referensi original.

Perbandingan visual aktual: desktop **326×244 byte-identical**. Mobile **357×243 tidak byte-identical**: decoder RGBA menunjukkan hanya **dua piksel** di sudut border (x=5, y=0/1) berbeda, selisih kanal maksimal **1**; tidak ada piksel lain berubah. Orchestrator membaca kedua gambar final dan baseline mobile. Capture berada di ignored `node_modules/.cache`, tidak dikomit. Ini bukti fixture yang diuji, bukan klaim semua UI pixel-identical.

Batasan: browser fixture utama memakai `/transactions` desktop/mobile, bukan live DB atau seluruh alur analytics/dashboard/locale/browser lain. Single-select tidak punya consumer route nyata; logikanya diuji helper, bukan browser. Panel tidak diuji dengan mounted React harness. Quirk lama tetap ada. Build produksi, remote CI/deploy dan default-parallel worker #23 belum diverifikasi; runInBand bukan penutupan #23. Tidak ada migrasi/DB write pada scope ini.

CategoryDropdown, dua file tes, dan pembaruan handoff dikemas dalam **satu commit baru**, terpisah dari icons/storage/report/auth. `.gitignore` dan backlog asli milik pengguna tidak disertakan. Kandidat struktural berikutnya adalah SavedFiltersManager atau BackupSection, tetapi jangan mulai tanpa permintaan pengguna baru.

### SavedFiltersManager #13 — selesai (684 → 362 baris)

Pengguna meminta: “Lanjutkan refactor SavedFiltersManager sesuai handoff, pertahankan perilaku dan desain UI, lalu buat satu commit khusus setelah verifikasi.” Task berikutnya meminta melanjutkan task tersebut. Scope ini tidak mencakup refactor hook/API, redesign, hardening perilaku lama, atau komponen besar lain.

- `src/components/FilterSidebar/SavedFiltersManager.tsx`: parent **362 baris**, named export/props/defaults, sembilan `useState`, trigger/dropdown, urutan reset/clear/load, serta state name/error/loading bersama tetap di parent. Handler submit save/update dipusatkan di parent tanpa mengubah guard, urutan setter/await, fallback callback, atau precedence duplicateName sebelum success.
- `src/components/FilterSidebar/saved-filters/ManageFiltersModal.tsx`: **102 baris**; sensors Pointer/Keyboard, closestCenter, arrayMove dan markup modal dipindahkan verbatim kecuali imports/types/export.
- `SortableFilterItem.tsx`: **149 baris**; refs/transform/styles, grip listeners, rename Enter/button/Escape/blur, duplicate Swal, dan confirmed-only delete tetap seperti asli. `types.ts`: **5 baris**, hanya tiga alias tipe bersama.
- `SaveFilterNameModal.tsx`: **79 baris**, komponen presentasi terkontrol tanpa state baru. Parent merender **dua instance**, mempertahankan lifecycle masing-masing modal. Title/placeholder/autoFocus, centered/size sm, error feedback dan footer styling setara. Enter tidak mengecek loading; tombol tetap disabled saat loading. Hide reset name/error, bukan loading.
- Tidak ada file non-test baru >400 baris. `FilterSidebar.tsx`, CSS/types/utils FilterSidebar, `useSavedFilters.ts`, dan `savedFilterService.ts` memiliki blob working tree sama dengan HEAD. Konsumen, API, auth, database, konfigurasi, dan dependensi tidak berubah.

#### Bukti regresi dan review

`e2e/saved-filters-manager.spec.ts` menambahkan **enam tes Chromium** dengan fake API stateful untuk semua `/api/**` termasuk mutation, service workers diblokir, tanpa login/pengguna nyata atau live DB writes. Tes mencakup trim/blank/duplicate/failure/loading/reset, save/update Enter dan tombol, select/clear, rename Enter/tombol/Escape/blur dan failure lama, cancel/confirm delete, reorder keyboard/pointer, serta mobile offcanvas.

| Pemeriksaan | Hasil aktual |
| --- | --- |
| Baseline Implementer sebelum kode produk | 6/6 lulus pada tiga run beruntun terhadap source asli |
| Final spec Implementer setelah ekstraksi | 6/6 lulus; ulang mobile 1/1 lulus |
| `npm run validate` — Orchestrator | TypeScript + ESLint lulus, exit 0 |
| `npm test -- --runInBand --detectOpenHandles --silent` — Orchestrator | 45 suites / 621 tests lulus; satu suite / sembilan auth DB opt-in tests dilewati, exit 0, tanpa laporan open handles |
| `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3103 PLAYWRIGHT_BROWSERS_PATH=0 NODE_OPTIONS='--use-system-ca' npm run test:e2e -- --workers=1` — Orchestrator | Full Chromium **30 lulus / satu auth DB test dilewati**, exit 0 |
| Diff, hash, dan visual — Orchestrator | Diff whitespace bersih; enam final capture modal desktop/mobile byte-identical baseline berdasarkan SHA-256; seluruh gambar final dibaca |
| Review independen SFM-REVIEW-01 | Tidak ada blocker/regresi dalam scope; original/source/diff/spec penuh diperiksa. Reviewer menjalankan tsc, scoped ESLint dan diff check, exit 0; Manage/Sortable dibandingkan mekanis dan identik kecuali export/whitespace |

Capture berada di ignored `node_modules/.cache/saved-filters-{save,update,manage}-{desktop,mobile}-{baseline,final}.png`, tidak dikomit. Capture manage-mobile pertama berbeda pada dua baris piksel tepi atas; ulang final identik baseline (SHA-256 `5b84c9e23a2d9033309859d9ef551608895b1882d9710b6cf46721c147db2b40`). Ini bukti fixture yang diuji, bukan jaminan semua variasi UI pixel-identical; timing transisi modal dapat memengaruhi capture.

Kegagalan baseline awal berasal dari asumsi harness: Modal.Title berupa div, warna tema bukan default Bootstrap, Close ambigu, focus/blur dan Escape asli. Keyboard reorder awal mengalami race karena dnd-kit memasang listener keydown dalam timer setelah start; spec menunggu live region dan satu macrotask halaman, tanpa menambah timeout produk. Tidak ada product fix untuk meluluskan baseline.

#### Batasan dan risiko lama yang dipertahankan

- Browser memakai fixture `/transactions` desktop/mobile, bukan live DB atau seluruh konteks analytics/budgets/dashboard/debts/browser/locale. Tidak ada mounted Jest tests baru; tidak ada helper murni baru yang layak diuji, dan Jest node harness lama dipertahankan.
- Reviewer mencatat potensi **injeksi HTML** pre-existing karena `filter.name` diinterpolasi ke Swal `html` saat konfirmasi delete. Tidak diperbaiki dalam scope behavior-preserving; hardening memerlukan scope keamanan terpisah.
- Enter saat loading dapat memicu request ganda; hide tidak reset loading; callback yang throw tidak ditangkap sehingga loading bisa tertahan. Rename non-duplicate failure tetap menutup editor; Escape rename juga menutup Manage Modal. Semua adalah perilaku asli, bukan regresi baru.
- Build produksi, remote CI/deploy, dan diagnosis default-parallel worker #23 belum diuji/diselesaikan. Tidak ada migrasi atau DB write pada scope ini. RunInBand bukan penutupan #23.

SavedFiltersManager, enam browser tests, dan pembaruan handoff ini dikemas dalam **satu commit baru**, terpisah dari scope CategoryDropdown/icons/storage/report/auth. `.gitignore` dan `docs/refactor-backlog.md` milik pengguna tidak disertakan. #13 tetap **sebagian selesai**; scope `BackupSection` kemudian dilanjutkan melalui permintaan pengguna terpisah dan hasilnya dicatat di bawah.

### BackupSection #13 — selesai (479 → 132 baris)

**BKS-01 — Orchestrator → pengguna; terverifikasi untuk scope ekstraksi.** Pengguna meminta refactor sesuai handoff, mempertahankan perilaku/UI, lalu satu commit khusus setelah verifikasi. Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, baseline HEAD `b51a7a0e88a70abd87e21b016d57a585eb1ddec8`. Review independen **tidak dilakukan**: roster memberRef Team tidak tersedia pada konteks saat ini, sehingga tidak dilakukan delegasi melalui identitas sesi lama atau sarana pengganti. Orchestrator melakukan implementasi, pemeriksaan source/diff, dan verifikasi aktual; ini bukan klaim review independen.

#### Hasil dan pemetaan kriteria penerimaan

- `app/(app)/settings/sections/BackupSection.tsx`: parent **132 baris**, tetap named export tanpa props. Header, info banner, state/handler export, dan best practices tetap di parent. Consumer `/settings?section=backup`, barrel, service, API, auth, database, CSS, tipe domain, konfigurasi dan dependensi tidak berubah.
- `app/(app)/settings/sections/backup/useBackupImport.ts`: **193 baris**. Enam state impor, input ref, selection-generation ref, `useAuth` dan handlers berada dalam hook yang dipanggil tanpa syarat pada parent yang sama. Tidak ada effect, memoization, cleanup, remount, atau guard baru. Default merge, file-empty early return, stale validation checks, clear invalidation, cross-account merge block, dua konfirmasi replace lintas akun, progress callback, catch/finally, reset setelah alert sukses, dan redirect hanya jika `isConfirmed` tetap sama.
- `app/(app)/settings/sections/backup/BackupImportCard.tsx`: **162 baris**, presentasi terkontrol tanpa state baru dan tanpa elemen wrapper tambahan. JSX impor dipindah dengan perubahan indentasi saja; tipe props memakai `ReturnType<typeof useBackupImport>` melalui type-only import. Mode controls, preview, input, tombol clear/import, warna, teks dan progress tetap sama.
- `src/lib/backup/importSummary.ts`: **45 baris**, `buildImportedRows`, `buildSkippedBlock`, dan `buildImportSuccessHtml`. Urutan sepuluh entity, total imported (termasuk updated, tidak dijumlah dua kali), suffix hanya jika updated >0, fallback nol, total skipped, warning HTML dan whitespace template asli dipertahankan.
- `src/lib/backup/__tests__/importSummary.test.ts`: **17 tes baru**. Mencakup urutan/fallback, updated subset, negatif/partial counts, skipped totals termasuk debtLabels/savedFilters, omission guard, urutan warning/list/skipped, template whitespace, raw warning HTML, serta response tanpa data tanpa menambah success guard.
- `e2e/backup-section.spec.ts`: **8 regresi baru**, lulus pada source asli sebelum ekstraksi dan pada hasil akhir. Mencakup download export/sukses/gagal, ekstensi/JSON/preview/clear, tiga race pemilihan file, cancel merge, summary/warning/skipped, dismiss sukses tanpa redirect, merge lintas akun diblokir, kedua konfirmasi replace, redirect confirmed-only, progress upload/import dengan control lock, SSE/HTTP/no-result failure dan retry, serta mobile preview/replace/cancel.
- Seluruh request `/api/**` pada spec backup di-fulfill dengan fixture lokal, service worker diblokir dan request eksternal di-abort. File memakai JSON fixture dan identitas `.invalid`, bukan data pengguna. Progress tertahan dimodelkan dengan response stream browser setelah request POST fixture: ini menguji UI callback, **bukan upload Vercel Blob nyata**. Tidak ada login nyata, migrasi atau database write.

#### Verifikasi aktual Orchestrator

- `npm run validate`: TypeScript dan ESLint **lulus, exit 0** setelah ekstraksi.
- `npm test -- --runInBand --runTestsByPath src/lib/backup/__tests__/importSummary.test.ts src/services/__tests__/backupService.test.ts src/services/__tests__/backupTransport.test.ts`: **3 suites / 33 tes lulus, exit 0** (17 helper baru + 16 service/transport existing).
- `npm test -- --runInBand --detectOpenHandles --silent`: **46 suites / 638 tes lulus**, satu suite/sembilan tes auth DB opt-in skipped, **exit 0**; tidak ada laporan open handles. Ini tidak menutup backlog #23 default parallel.
- Baseline dan final focused Chromium masing-masing **8/8 lulus, exit 0**, dengan `MSYS_NO_PATHCONV=1 NEXT_PUBLIC_API_URL='/api/v1' PLAYWRIGHT_PORT=3104 PLAYWRIGHT_BROWSERS_PATH=0 BACKUP_CAPTURE=baseline` atau `final`, `NODE_OPTIONS='--use-system-ca' npm run test:e2e -- e2e/backup-section.spec.ts --workers=1`.
- Full Chromium memakai prefix environment yang sama tanpa BACKUP_CAPTURE: `npm run test:e2e -- --workers=1` menghasilkan **38 lulus / satu auth DB opt-in skipped, exit 0**. Run ini sempat mencatat log Next dev `Error: aborted`/`ECONNRESET` pada perpindahan alur smoke/storage. Focused rerun `e2e/smoke.spec.ts e2e/storage-preferences.spec.ts --workers=1` menghasilkan **5/5 lulus, exit 0** tanpa log aborted; root cause tidak disimpulkan atau diperbaiki dalam scope ini.
- Comparator read-only TypeScript atas `git show HEAD:app/(app)/settings/sections/BackupSection.tsx` membuktikan AST `handleFileSelect`, `clearSelectedFile`, dan `handleExport` identik; AST `handleImport` identik setelah mengganti blok summary dengan pemanggilan helper. JSX Card impor identik setelah normalisasi indentasi, parent JSX identik setelah mengganti Card dengan komponen dan normalisasi line endings. Mismatch awal comparator parent berasal dari CRLF vs LF, bukan perubahan JSX.
- Helper menghasilkan HTML **byte-identical** terhadap ekspresi source asli untuk enam kombinasi fixture (missing data, basic counts, updated/skipped/raw warning × merge/replace).
- Tujuh PNG di `node_modules/.cache/backup-{initial-desktop,valid-desktop,merge-confirm-desktop,success-desktop,initial-mobile,replace-mobile,replace-confirm-mobile}-{baseline,final}.png` **byte-identical**; hash SHA-256 dibandingkan dan semua gambar final dibaca visual oleh Orchestrator. Captures mencakup overlay header/overflow asli pada fixture mobile, bukan klaim bahwa seluruh kombinasi UI bebas masalah. Artefak cache tidak dikomit.
- Blob Git delapan file di luar scope diperiksa dan **unchanged**: settings page/barrel, backupService, backup types/schema, import API, playwright config, package.json. `git diff --check` **lulus, exit 0**.

#### Batasan, risiko lama, dan scope commit

- Review independen tidak tersedia; tidak ada verdict Reviewer yang dikarang. Browser memakai Chromium/dev server dan fixture, bukan produksi, live DB, upload Blob nyata, semua browser/locale, atau mounted React Jest tests. Build produksi/remote CI/deploy tidak dijalankan.
- HTML email dan warning masih diinterpolasi mentah dalam Swal. Potensi injeksi HTML, overflow mobile pada nama/email panjang, serta tidak adanya lock selama konfirmasi adalah perilaku lama; hardening/fix memerlukan scope terpisah. Tidak ada perubahan perilaku demi meluluskan tes.
- Empat kegagalan baseline awal berasal dari harness: Swal menambah input file tersembunyi; konten di belakang popup mendapat aria-hidden; Escape perlu ditujukan ke tombol popup yang fokus. Locator diperketat pada settings container dan tombol dialog. Produk dan timeout tidak diubah. Race fixture memakai satu macrotask untuk menyelesaikan continuation sebelum assertion absence, bukan delay polling produk.
- Perubahan BKS-01 adalah parent, hook, card, helper, dua file tes, dan pembaruan handoff ini: **tujuh file** untuk satu commit baru. `.gitignore` modified dan `docs/refactor-backlog.md` untracked adalah pekerjaan pengguna dan tidak disertakan. Tidak ada staging/commit oleh worker, push, PR, deploy, atau tindakan destruktif.
- #13 tetap **sebagian selesai**. Langkah berikutnya adalah pilihan pengguna antara facade #12, diagnosis worker #23, hardening Swal, atau ekstraksi file lain setelah inventaris baru; Orchestrator tidak memulai scope berikutnya otomatis.

## 10. Investigasi worker #23 dan malware #14

### Jest worker

Belum ada root cause terbukti. Tidak ada perbaikan/config forceExit diterapkan.

Riset read-only menemukan kandidat, bukan kepastian:

- Route suites yang mengimpor Prisma memock modulnya, tidak terbukti membuat pg pool nyata.
- Real `@vercel/blob/client` pada backup tests berpotensi membawa undici side effects.
- Next/server dan AI SDK initialization juga kandidat module-load side effects.
- Backup heartbeat cleared dalam finally dan test membaca response.text.
- SSE reader error path di backupService punya risiko cancel/releaseLock, tetapi belum terbukti dieksekusi oleh suite yang warning.

Lanjutkan per-suite parallel/module-load diagnosis; jangan menutup dengan maxWorkers=2 atau runInBand saja.

### Malware history

Audit read-only mengonfirmasi payload historis terkait fake font JS, VS Code folderOpen task, dan workflow exfiltration/C2 pada beberapa commit lama, termasuk konteks `21a437c "remove malware"`.

**Tidak ada bukti bahwa payload dieksekusi, terjadi exfiltration, repo public, atau mesin kini compromised.** Tidak ditemukannya payload aktif bukan forensic guarantee. Jangan mengulang klaim berlebihan dari laporan terdahulu.

CI baru ditulis dari nol; jangan restore/cherry-pick workflow historis. Credential rotation, audit akun/remote, dan rewrite history memerlukan kewenangan terpisah. Jangan menjalankan payload atau membagikan rahasia untuk investigasi.

### Tes token kedaluwarsa — jwt.test.ts selesai; refreshSession.test.ts terverifikasi, tanpa commit

**JKT-01 — Orchestrator → pengguna; committed dan terverifikasi di `19585d28f01f507ffc4afca560b96e02a957dadd`.** Pengguna memilih “keduanya berurutan sebagai scope terpisah” (perbaikan `jwt.test.ts` dahulu, lalu cleanup domain debts). Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, baseline HEAD `f0b12d6903ba144f49ce975e506ca94ecae38beb`, working tree bersih saat mulai. Scope hanya tes yang kedaluwarsa; non-goals: perubahan `src/lib/auth/jwt.ts`, perilaku token, tes auth lain, domain facade, konfigurasi/dependensi. Delegasi tim tidak tersedia (`TEAM_STAGE_UNAVAILABLE`); Orchestrator mengerjakan langsung dan **review independen tidak dijalankan**.

- **Penyebab:** `src/lib/auth/__tests__/jwt.test.ts` membuat pasangan token dengan `now` terkunci `2026-12-21T00:00:00.000Z`, sedangkan `verifyAccessToken`/`verifyRefreshToken` memeriksa `exp` terhadap jam nyata. Token akses berumur 24 jam sehingga tes gagal dengan `TokenExpiredError` sejak `2026-12-22T00:00:00Z`.
- **Perubahan:** satu baris pada tes tersebut, `now` kini diambil dari jam nyata (`new Date()`) dengan komentar penjelas. Ini mengikuti konvensi tes lain di file yang sama (mis. `Date.now() - 2 * DAY_MS`). Assertion `exp` dan `refreshExpiresAt` tetap deterministik karena dihitung dari `now` yang sama yang diberikan ke `issueTokenPair`. Tidak ada perubahan pada implementasi `jwt.ts`.
- **Bukti:** `npx jest src/lib/auth/__tests__/jwt.test.ts --runInBand`: **9/9 lulus, exit 0**. `npm test -- --runInBand --detectOpenHandles --silent`: **46 suite / 638 tes lulus, satu suite/sembilan tes auth DB opt-in dilewati, exit 0**; tidak ada laporan open handles. `npm run validate` **lulus, exit 0**. `git diff --check` lulus. Chromium tidak dijalankan karena tidak ada perubahan pada kode aplikasi atau spec browser.
- Batasan: perbaikan belum dibuktikan mengatasi kegagalan pada tanggal berikutnya selain dengan alasan penyebab dan lulusnya tes setelah tanggal kedaluwarsa yang lama. Review independen tidak tersedia. Build produksi dan remote CI tidak dijalankan.
- **Temuan terkait di luar scope:** `src/lib/auth/__tests__/refreshSession.test.ts` memakai `now` terkunci `2026-12-21T12:00:00Z` untuk menerbitkan token dan lalu memanggil `verifyRefreshToken` dengan jam nyata (baris 101, 113, 215; modul `refreshSession.ts` baris 124 juga memverifikasi tanpa `now`). Token di sana berumur 7 hari, sehingga menurut pembacaan kode tes akan mulai gagal sekitar `2026-12-28T12:00:00Z`. Belum diperbaiki pada scope ini; penanganannya ada di RFS-01 di bawah.
- Commit aktual: **`19585d28f01f507ffc4afca560b96e02a957dadd`** dengan pesan `test(auth): ambil waktu token dari jam nyata agar tes tidak kedaluwarsa`, parent `f0b12d6903ba144f49ce975e506ca94ecae38beb`, berisi tepat `src/lib/auth/__tests__/jwt.test.ts` dan handoff. Tes tidak dijalankan ulang untuk commit. Tidak ada push.

### Tes sesi refresh kedaluwarsa — perbaikan refreshSession.test.ts di-commit di `76edb1a`

**RFS-01 — Orchestrator → pengguna; committed dan terverifikasi di `76edb1a70b765949849f0b407937f8d02fb6ece3`.** Pengguna memasukkan perbaikan `refreshSession.test.ts` sebagai scope ketiga setelah debts. Repo/worktree `D:/Project/FinanceApp/finance-web`, branch `fix/refactor-backlog`, baseline HEAD `1125b1a78d5624398c8cdbd61636f1006b238c95`, working tree bersih saat mulai. Scope hanya tes; non-goals: perubahan `src/lib/auth/refreshSession.ts`, perilaku sesi/rotasi token, tes auth lain, konfigurasi/dependensi. Delegasi tim tidak tersedia; Orchestrator mengerjakan langsung dan **review independen tidak dijalankan**.

- **Penyebab:** `src/lib/auth/__tests__/refreshSession.test.ts` memakai satu `now` terkunci `2026-12-21T12:00:00.000Z` untuk menerbitkan token, sedangkan `verifyRefreshToken` (dipanggil tes pada baris 101, 113, 215 dan modul `refreshSession.ts` baris 124) memeriksa `exp` terhadap jam nyata. Token refresh berumur 7 hari, sehingga tes akan mulai gagal sekitar `2026-12-28T12:00:00Z`.
- **Perubahan:** satu baris pada tes, `now` kini diambil dari jam nyata (`new Date()`) dengan komentar penjelas. Seluruh perhitungan waktu di file (mis. `expires_at`, `created_at`, `revoked_at`, `later = now + 1000`, token legacy berumur satu hari) bersifat relatif terhadap `now` dan tidak memakai `Date.now()` lain, sehingga assertion tidak berubah. Tidak ada perubahan pada implementasi `refreshSession.ts`.
- **Bukti:** `npx jest src/lib/auth/__tests__/refreshSession.test.ts --runInBand`: **24/24 lulus, exit 0**. `npm test -- --runInBand --detectOpenHandles --silent`: **46 suite / 638 tes lulus, satu suite/sembilan tes auth DB opt-in dilewati, exit 0**. `npm run validate` **lulus, exit 0**. `git diff --check` lulus. Chromium tidak dijalankan karena tidak ada perubahan pada kode aplikasi atau spec browser.
- Batasan: perbaikan dibuktikan dengan penyebab dan lulusnya tes setelah perbaikan yang sama pada `jwt.test.ts`; kegagalan aslinya tidak direproduksi dengan memajukan jam. Review independen tidak tersedia. Build produksi dan remote CI tidak dijalankan.
- **Scope commit disetujui:** pengguna meminta “scope sebelumnya commit dulu aja”, mencakup `src/lib/auth/__tests__/refreshSession.test.ts` dan `docs/refactor-backlog-handoff.md`. Satu commit atomic dibuat setelah verifikasi ulang; hash dan isi diverifikasi melalui Git oleh Orchestrator: **`76edb1a70b765949849f0b407937f8d02fb6ece3`**, parent `1125b1a78d5624398c8cdbd61636f1006b238c95`, pesan `test(auth): ambil waktu sesi refresh dari jam nyata agar tes tidak kedaluwarsa`, berisi tepat dua file tersebut. Tidak ada izin push/PR/deploy.

## 11. Urutan lanjut yang disarankan

1. Baca handoff + backlog, cek `git status`, branch, staged diff; jangan merusak perubahan pengguna.
2. Auth #4/#7 selesai di `b76c49a`. Jangan mengulang implementasi atau migrasi lokal; legacy session harus login ulang. Jika mengubah auth lagi, jalankan fresh verification yang sesuai.
3. Structural `IncomesExpensesReport`, `CategoryDropdown`, `SavedFiltersManager` dan `BackupSection`, storage #15, serta icons #20 selesai sebagai scope terpisah (bagian 9). Cleanup facade categories, labels, accounts dan budgets #12 sudah dikomit; budgets dikonfirmasi di `0de2eb5f176a8137bcd74a55ff218df4a92ec06c`. Cleanup facade analytics #12 dikonfirmasi di `9b82a7f0263daf6379b5c0505ebbd32031799f62` setelah hash/isi/statusnya diverifikasi melalui Git. Rincian bukti/status di bagian 9. Cleanup facade transactions #12 dikonfirmasi di `f0b12d6903ba144f49ce975e506ca94ecae38beb` setelah hash/isi/statusnya diverifikasi melalui Git. Cleanup facade debts #12 dikonfirmasi di `1125b1a78d5624398c8cdbd61636f1006b238c95` setelah hash/isi/statusnya diverifikasi melalui Git; perbaikan `jwt.test.ts` di `19585d28f01f507ffc4afca560b96e02a957dadd`. Perbaikan `refreshSession.test.ts` di-commit di `76edb1a70b765949849f0b407937f8d02fb6ece3` (RFS-01, bagian 10). Cleanup facade transfers #12 telah direview dan terverifikasi (TRF-12-01, bagian 9). Sesuai permintaan pengguna, jangan staging atau commit tanpa izin eksplisit berikutnya. Domain tersisa #12 (auth) masih memerlukan audit konsumen sebagai scope tersendiri. Kandidat berikutnya: domain lain #12, diagnosis worker #23, hardening Swal, atau file besar lain setelah inventaris baru sesuai prioritas pengguna; masing-masing terpisah tanpa behavior drift. Jangan mulai scope berikutnya tanpa permintaan pengguna.
4. Diagnosis default parallel worker warning; lengkapi integration testing hanya dengan environment/izin DB yang sesuai.
5. Setiap laporan: status selesai/sebagian/terblokir, lokasi perubahan, command + hasil aktual, serta bagian belum diuji. Jangan menyebut seluruh backlog selesai hanya karena test suite lulus.
