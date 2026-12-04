import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  FiArrowDown,
  FiArrowRight,
  FiBarChart2,
  FiCheck,
  FiCreditCard,
  FiDownload,
  FiList,
  FiPieChart,
  FiSliders,
} from 'react-icons/fi';
import HomeAuthRedirect from '@/components/common/HomeAuthRedirect';
import styles from './home.module.css';

const title = 'BudgetMate | Kelola Keuangan Pribadi dalam Satu Tempat';
const description =
  'Pahami ke mana uangmu pergi. Catat pemasukan dan pengeluaran, pantau saldo, atur anggaran, dan kelola utang dengan BudgetMate.';

const previews = {
  dashboard: {
    src: '/images/dashboard-screen.png',
    height: 600,
    alt: 'Dashboard BudgetMate dengan saldo akun, kekayaan bersih, tren saldo, transaksi terbaru, dan status anggaran.',
  },
  account: {
    src: '/images/account-screen.png',
    height: 470,
    alt: 'Layar Accounts dengan daftar rekening bank, uang tunai, dompet digital, dan opsi melihat akun yang diarsipkan.',
  },
  transaction: {
    src: '/images/transaction-screen.png',
    height: 470,
    alt: 'Layar Transactions dengan riwayat pemasukan, pengeluaran, dan transfer serta pencarian dan filter.',
  },
  debt: {
    src: '/images/debt-screen.png',
    height: 470,
    alt: 'Layar Debts dengan tab Credit dan Debit, jumlah tersisa, dan progres pembayaran.',
  },
  budget: {
    src: '/images/budget-screen.png',
    height: 470,
    alt: 'Layar Budgets dengan ringkasan bulanan dan tahunan serta progres anggaran per kategori.',
  },
  analytic: {
    src: '/images/analytic-screen.png',
    height: 470,
    alt: 'Layar Analytics membandingkan pemasukan dan pengeluaran dua bulan, dengan tab tren saldo dan arus kas.',
  },
} as const;

export const metadata: Metadata = {
  title,
  description,
  ...(process.env['NEXT_PUBLIC_APP_URL'] && {
    metadataBase: new URL(process.env['NEXT_PUBLIC_APP_URL']),
  }),
  openGraph: {
    type: 'website',
    siteName: 'BudgetMate',
    locale: 'id_ID',
    title,
    description,
    ...(process.env['NEXT_PUBLIC_APP_URL'] && {
      images: [
        {
          url: '/images/demo/dashboard.webp',
          width: 960,
          height: previews.dashboard.height,
          alt: previews.dashboard.alt,
        },
      ],
    }),
  },
  twitter: { card: 'summary_large_image', title, description },
};

const navigation = [
  { href: '#features', label: 'Fitur' },
  { href: '#get-started', label: 'Cara Kerja' },
  { href: '#privasi', label: 'Privasi' },
];

const problems = [
  {
    icon: FiCreditCard,
    title: 'Saldo tersebar',
    description: 'Rekening, uang tunai, dan dompet digital ada di tempat berbeda.',
  },
  {
    icon: FiList,
    title: 'Pengeluaran sulit dilacak',
    description: 'Belanja kecil sehari-hari sering luput sampai jumlahnya terasa besar.',
  },
  {
    icon: FiPieChart,
    title: 'Sisa anggaran tidak jelas',
    description: 'Sulit tahu kapan harus mengerem kalau tidak tahu berapa yang sudah terpakai.',
  },
];

const features = [
  {
    screen: 'dashboard',
    label: 'Dashboard',
    title: 'Lihat kondisi keuanganmu dalam sekejap.',
    description:
      'Lihat kekayaan bersih, tren saldo, pengeluaran per kategori, dan perbandingan pemasukan dengan pengeluaran. Cek juga transaksi terakhir dan status anggaran tanpa pindah halaman.',
  },
  {
    screen: 'account',
    label: 'Accounts',
    title: 'Semua saldo dalam satu tempat.',
    description:
      'Pantau rekening bank, uang tunai, dan dompet digital. Arsipkan akun yang sudah tidak kamu pakai tanpa mencampurnya dengan akun aktif.',
  },
  {
    screen: 'transaction',
    label: 'Transactions',
    title: 'Tahu uang masuk dan keluar untuk apa.',
    description:
      'Catat pemasukan, pengeluaran, dan transfer antar akun. Cari dan urutkan catatan, atau saring berdasarkan akun dan kategori.',
  },
  {
    screen: 'debt',
    label: 'Debts',
    title: 'Pantau utang dan piutang tanpa terlewat.',
    description:
      'Catat uang yang kamu pinjam atau pinjamkan. Lihat pembayaran yang sudah dicatat dan berapa yang masih tersisa.',
  },
  {
    screen: 'budget',
    label: 'Budgets',
    title: 'Jaga pengeluaran sesuai rencana.',
    description:
      'Tetapkan batas bulanan dan tahunan per kategori. Pantau berapa yang sudah terpakai dan tampilkan proyeksi untuk melihat arahnya.',
  },
  {
    screen: 'analytic',
    label: 'Analytics',
    title: 'Pahami pola keuanganmu dari waktu ke waktu.',
    description:
      'Bandingkan pemasukan dan pengeluaran antarperiode, pelajari tren saldo dan arus kas, lalu telusuri detailnya lewat grafik dan laporan lanjutan.',
  },
] as const;

const steps = [
  {
    title: 'Tambahkan akun keuanganmu',
    description:
      'Mulai dari satu rekening, dompet digital, atau uang tunai yang paling sering kamu pakai.',
  },
  {
    title: 'Catat transaksi',
    description:
      'Tambahkan pemasukan, pengeluaran, dan transfer saat terjadi, tanpa harus memasukkan seluruh riwayatmu.',
  },
  {
    title: 'Atur anggaran dan evaluasi',
    description:
      'Tetapkan batas pengeluaran, lalu gunakan laporan untuk melihat apa yang perlu disesuaikan.',
  },
];

function Brand() {
  return (
    <a href="#beranda" className={styles['brand']}>
      <Image src="/images/logo-image-only.svg" alt="" width={36} height={36} />
      BudgetMate
    </a>
  );
}

function SignUpLink({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <Link
      href="/register"
      className={`${styles['button']} ${light ? styles['buttonLight'] : styles['buttonPrimary']} ${compact ? styles['buttonCompact'] : ''}`}
    >
      {compact ? 'Mulai Sekarang' : 'Mulai Kelola Keuangan'}
      <FiArrowRight aria-hidden="true" />
    </Link>
  );
}

function ProductImage({
  screen,
  hero = false,
  wide = false,
}: {
  screen: keyof typeof previews;
  hero?: boolean;
  wide?: boolean;
}) {
  return (
    <Image
      {...previews[screen]}
      width={960}
      sizes={
        hero
          ? '(min-width: 1280px) 680px, (min-width: 1024px) 54vw, (min-width: 768px) 700px, 94vw'
          : `(min-width: 1280px) ${wide ? '720' : '570'}px, (min-width: 1024px) ${wide ? '60' : '46'}vw, (min-width: 768px) 46vw, 94vw`
      }
      preload={hero}
      className={styles['productImage']}
    />
  );
}

export default function Home() {
  return (
    <HomeAuthRedirect>
      <div id="beranda" className={styles['page']} lang="id">
        <a href="#konten" className={styles['skip']}>
          Lewati ke konten utama
        </a>
        <header className={styles['header']}>
          <nav className={`${styles['container']} ${styles['nav']}`} aria-label="Navigasi utama">
            <Brand />
            <div className={styles['navLinks']}>
              {navigation.map(({ href, label }) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
              <Link href="/login" className={styles['mobileSignIn']}>
                Masuk
              </Link>
            </div>
            <div className={styles['navActions']}>
              <Link href="/login" className={styles['desktopSignIn']}>
                Masuk
              </Link>
              <SignUpLink compact />
            </div>
          </nav>
        </header>

        <main id="konten" tabIndex={-1}>
          <section className={styles['hero']} aria-labelledby="hero-title">
            <div className={`${styles['container']} ${styles['heroGrid']}`}>
              <div className={styles['heroCopy']}>
                <p className={styles['heroKicker']}>
                  <span aria-hidden="true" />
                  Pencatat keuangan pribadi
                </p>
                <h1 id="hero-title">
                  Pahami ke mana uangmu pergi.
                  <br />
                  <span>Atur belanjamu.</span>
                </h1>
                <p className={styles['heroDescription']}>
                  Catat pemasukan dan pengeluaran, pantau rekening dan dompet digital, atur
                  anggaran, dan kelola utang dalam satu tempat.
                </p>
                <div className={styles['heroActions']}>
                  <SignUpLink />
                  <a
                    href="#features"
                    className={`${styles['button']} ${styles['buttonSecondary']}`}
                  >
                    Lihat Fitur <FiArrowDown aria-hidden="true" />
                  </a>
                </div>
                <p className={styles['heroNote']}>
                  <FiCheck aria-hidden="true" /> Mulai dengan satu akun. Tidak perlu menghubungkan
                  bank.
                </p>
              </div>

              <div className={styles['heroPreview']}>
                <figure className={styles['previewFrame']}>
                  <figcaption className={styles['previewBar']}>
                    <span className={styles['previewName']}>
                      <FiBarChart2 aria-hidden="true" /> Ringkasan keuangan
                    </span>
                    <span className={styles['sampleLabel']}>Data contoh</span>
                  </figcaption>
                  <ProductImage screen="dashboard" hero />
                </figure>
                <div className={styles['previewKey']} aria-hidden="true">
                  <span>Saldo &amp; tren</span>
                  <span>Transaksi terakhir</span>
                  <span>Status anggaran</span>
                </div>
              </div>
            </div>
          </section>

          <section
            className={`${styles['container']} ${styles['problem']}`}
            aria-labelledby="problem-title"
          >
            <div className={styles['problemIntro']}>
              <p className={styles['kicker']}>Kenapa BudgetMate?</p>
              <h2 id="problem-title">Uang sering habis, tapi tidak tahu ke mana perginya?</h2>
              <p>
                Kalau catatan dan saldo tersebar, gambaran besarnya sulit terlihat. BudgetMate
                menyatukan saldo, transaksi, dan rencana belanja agar kamu tahu apa yang perlu
                diperhatikan.
              </p>
            </div>
            <ul className={styles['problemList']}>
              {problems.map(({ icon: Icon, title: problemTitle, description: detail }) => (
                <li key={problemTitle}>
                  <span className={styles['problemIcon']}>
                    <Icon aria-hidden="true" />
                  </span>
                  <div>
                    <h3>{problemTitle}</h3>
                    <p>{detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section id="features" className={styles['features']} aria-labelledby="features-title">
            <div className={styles['container']}>
              <div className={styles['sectionIntro']}>
                <p className={styles['kicker']}>Jelajahi BudgetMate</p>
                <h2 id="features-title">Semua yang kamu butuhkan untuk mengelola keuangan.</h2>
                <p>
                  Dari mencatat transaksi harian sampai memahami kondisi keuangan secara
                  keseluruhan. Semua pratinjau memakai data contoh.
                </p>
              </div>
              <div className={styles['featureGrid']}>
                {features.map(
                  ({ screen, label, title: featureTitle, description: detail }, index) => {
                    const wide = screen === 'dashboard' || screen === 'analytic';
                    return (
                      <article
                        key={screen}
                        className={`${styles['feature']} ${wide ? styles['featureWide'] : ''} ${screen === 'analytic' ? styles['featureAnalytics'] : ''}`}
                      >
                        <div className={styles['featureCopy']}>
                          <p className={styles['featureLabel']}>
                            <span aria-hidden="true">0{index + 1}</span>
                            <span lang="en">{label}</span>
                          </p>
                          <h3>{featureTitle}</h3>
                          <p className={styles['featureDescription']}>{detail}</p>
                        </div>
                        <div className={styles['featureVisual']}>
                          <ProductImage screen={screen} wide={wide} />
                        </div>
                      </article>
                    );
                  }
                )}
              </div>
            </div>
          </section>

          <section
            id="get-started"
            className={`${styles['container']} ${styles['steps']}`}
            aria-labelledby="steps-title"
          >
            <div className={styles['sectionIntro']}>
              <p className={styles['kicker']}>Cara kerja</p>
              <h2 id="steps-title">Mulai dari yang sederhana. Kelola secara bertahap.</h2>
            </div>
            <ol className={styles['stepList']}>
              {steps.map(({ title: stepTitle, description: detail }, index) => (
                <li key={stepTitle}>
                  <span className={styles['stepNumber']} aria-hidden="true">
                    0{index + 1}
                  </span>
                  <div>
                    <h3>{stepTitle}</h3>
                    <p>{detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section id="privasi" className={styles['trust']} aria-labelledby="trust-title">
            <div className={`${styles['container']} ${styles['trustGrid']}`}>
              <div>
                <p className={styles['kicker']}>Privasi &amp; kendali</p>
                <h2 id="trust-title">Kamu yang menentukan apa yang dicatat.</h2>
              </div>
              <ul className={styles['trustList']}>
                <li>
                  <FiSliders aria-hidden="true" />
                  <div>
                    <h3>Tidak perlu menghubungkan rekening</h3>
                    <p>
                      Tambahkan akun dan transaksi secara manual. Kamu tidak perlu memberikan kata
                      sandi atau PIN bank.
                    </p>
                  </div>
                </li>
                <li>
                  <FiDownload aria-hidden="true" />
                  <div>
                    <h3>Unduh salinan catatanmu</h3>
                    <p>
                      Gunakan fitur <span lang="en">Backup &amp; Restore</span> di pengaturan untuk
                      mengekspor cadangan data.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          </section>

          <section
            className={`${styles['container']} ${styles['final']}`}
            aria-labelledby="final-title"
          >
            <div className={styles['finalCard']}>
              <div>
                <h2 id="final-title">Mulai ambil kendali atas keuanganmu hari ini.</h2>
                <p>
                  Kenali pola pengeluaranmu, atur anggaran, dan buat keputusan keuangan dengan lebih
                  percaya diri.
                </p>
              </div>
              <SignUpLink light />
            </div>
          </section>
        </main>

        <footer className={styles['footer']}>
          <div className={`${styles['container']} ${styles['footerInner']}`}>
            <div>
              <Brand />
              <p>Catat, atur, dan pahami keuangan pribadimu dalam satu tempat.</p>
            </div>
            <nav aria-label="Navigasi footer" className={styles['footerLinks']}>
              {navigation.map(({ href, label }) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
              <Link href="/login">Masuk</Link>
            </nav>
          </div>
        </footer>
      </div>
    </HomeAuthRedirect>
  );
}
