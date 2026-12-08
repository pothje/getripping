export type PlatformId = 'getripping' | 'pulseboost';

export type ComparisonCategory =
  | 'Tümü'
  | 'Mimari & AI'
  | 'Video Üretimi'
  | 'Analiz & Teşhis'
  | 'Platform & Erişim'
  | 'Maliyet';

export interface PipelineStage {
  index: string;
  title: string;
  subtitle: string;
  input: string;
  engine: string;
  output: string;
  detail: string;
}

export interface PlatformProfile {
  id: PlatformId;
  name: string;
  domain: string;
  tagline: string;
  paradigm: string;
  accentHex: string;
  imageSrc: string;
  imageAlt: string;
  figureCaption: string;
  summary: string;
  coreStrengths: string[];
  keyLimitations: string[];
  stages: PipelineStage[];
}

export interface ComparisonRow {
  id: string;
  dimension: string;
  category: Exclude<ComparisonCategory, 'Tümü'>;
  getripping: string;
  pulseboost: string;
  architecturalNote: string;
}

export type PulseDepth = 'standard' | 'high' | 'legendary';
export type RetentionPlatform = 'reels' | 'tiktok' | 'youtube_long';

export interface RetentionDiagnosticPoint {
  second: number;
  label: string;
  retention: number;
  flag?: string;
}

export interface DiagnosticPreset {
  depth: PulseDepth;
  label: string;
  targetAudience: string;
  creditIntensity: string;
  processingTime: string;
  focusCriteria: string[];
  points: RetentionDiagnosticPoint[];
}

export interface SourceCitation {
  id: number;
  publisher: string;
  title: string;
  scope: string;
}

export const REPORT_META = {
  issueLabel: 'Araştırma Dosyası · No. 14',
  dateLabel: 'Aralık 2026',
  readingTime: '8 dk okuma',
  title: 'Getripping ve PulseBoost AI: Otonom Üretim Hattı ile Yayın Öncesi Teşhis Motorunun Karşılaştırmalı Analizi',
  lead: 'İki platform da kısa ve uzun form video performansını yapay zekâ ile yükseltmeyi hedefliyor; ancak çalışma felsefeleri taban tabana zıt. Getripping, Claude Code üzerinde çalışan uçtan uca bir üretim ve dağıtım fabrikası kurarken; PulseBoost AI, insan eliyle kurgulanan videoları yayına girmeden saniye saniye teşhis eden platform duyarlı bir strateji koçu gibi çalışır.',
};

export const EXECUTIVE_STRIP = [
  {
    label: 'Temel Mimari',
    getripping: 'Ajan Tabanlı Üretim Hattı',
    pulseboost: 'Yayın Öncesi Teşhis Motoru',
  },
  {
    label: 'Çalışma Ortamı',
    getripping: 'Web + Yerel Claude Code',
    pulseboost: 'Web + iOS Mobil Uygulama',
  },
  {
    label: 'Ana Platform Odağı',
    getripping: 'Instagram Reels & Trial Reels',
    pulseboost: 'YouTube, Shorts, TikTok, Reels',
  },
  {
    label: 'Fiyatlandırma Modeli',
    getripping: '~$99/ay + Claude Code API/Max',
    pulseboost: 'Freemium + Aylık Kredi Planı',
  },
];

export const PLATFORMS: Record<PlatformId, PlatformProfile> = {
  getripping: {
    id: 'getripping',
    name: 'Getripping (Ripping)',
    domain: 'getripping.com',
    tagline: 'Otonom İçerik Üretim ve Büyüme Motoru',
    paradigm: 'Üret · Puanla · Trial Reels ile Test Et · Geri Dönüştür',
    accentHex: '#1E3A8A',
    imageSrc: '/src/assets/images/editorial_getripping_pipeline_1796494571746.jpg',
    imageAlt: 'Getripping otonom üretim mimarisini temsil eden geometrik dişli ve delikli kart düzenlemesi',
    figureCaption: 'Şek. 1 — Programatik üretim boru hattı: niş tarama, kod tabanlı render ve kapalı döngü test.',
    summary:
      'SaaS kurucuları, yazılım ürünleri ve büyüme odaklı üreticiler için tasarlanmış otonom bir Instagram içerik motorudur. Yerel geliştirici ortamında çalışan Claude Code ajanlarıyla birleşerek fikir bulmadan video kurgusuna ve yayına kadar tüm süreci otomatikleştirir.',
    coreStrengths: [
      'Rakip takibi, senaryo yazımı, video render ve yayınlamayı tek kapalı döngüde birleştirir.',
      'Virality Brain modülü videoyu yayın öncesi 100 üzerinden puanlayıp zaman damgalı revizyon verir.',
      'Instagram Trial Reels entegrasyonu sayesinde takipçileri yormadan kanca A/B testi yapar.',
      'Kazanan videoları otomatik olarak yeni kancalara veya Instagram karusellerine dönüştürür.',
    ],
    keyLimitations: [
      'Çalışmak için harici Claude Code (Max planı önerilir) gerektirir; token tüketimi ayrı faturalanır.',
      'Terminal ve geliştirici ortamı kurulumu gerektirdiği için kodsuz kullanıcılar için giriş bariyeri yüksektir.',
      'Ağırlıklı olarak Instagram Reels ekosistemine odaklanır; uzun form YouTube için tasarlanmamıştır.',
      'Otomatik üretim hacmi artarken insani özgünlük ve marka sesi kalibrasyonu sıkı denetim ister.',
    ],
    stages: [
      {
        index: '01',
        title: 'Niş ve Rakip Taraması',
        subtitle: 'Creator Tracking & Pattern Mining',
        input: 'Hedef niş hesapları, rakip Instagram profilleri ve ürün/SaaS bağlamı',
        engine: 'Performans sıralayıcı + etkileşim sinyali (izlenme, kaydetme, paylaşım) tarayıcısı',
        output: 'Yüksek performanslı kanıtlanmış format ve kanca havuzu',
        detail:
          'Sistem önce sıfırdan fikir tahmin etmek yerine belirlenen nişte halihazırda izlenme ve kaydetme rekoru kıran Reels videolarını izler. Hangi açılış yapısının ve görsel kurgunun dikkat çektiğini yapısal şablonlara ayırır.',
      },
      {
        index: '02',
        title: 'Psikoloji Tabanlı Senaryo Motoru',
        subtitle: 'Hook-First Script Synthesis',
        input: 'Kazanan referans videolar + marka tonu + ürün değer önerisi',
        engine: 'Yüksek etkileşimli içerik verileriyle eğitilmiş kanca ve senaryo ajanları (Claude Code)',
        output: 'Saniye bloklarına bölünmüş, seslendirme ve ekran metni hazır özgün senaryo',
        detail:
          'Kazanan formatı birebir kopyalamadan kullanıcının kendi ürününe veya uzmanlık alanına uyarlar. İlk 3 saniyedeki merak boşluğu, tempo kırılımları ve kapanış aksiyonu bu katmanda yazılır.',
      },
      {
        index: '03',
        title: 'Programatik Video Üretimi',
        subtitle: 'Code-Driven Rendering & Assembly',
        input: 'Onaylı senaryo + seslendirme / yüz varlıkları (veya HeyGen avatarı)',
        engine: 'Claude Code ajanı + programatik hareketli grafik (Remotion tarzı) ve kurgu boru hattı',
        output: 'Hareketli grafik, dinamik altyazı ve ses miksajı tamamlanmış dikey MP4 video',
        detail:
          'Geleneksel zaman çizelgesi (timeline) editörü yerine kodu kullanarak sahne geçişlerini, metin katmanlarını, seslendirmeyi ve opsiyonel sunucu katmanını dakikalar içinde otomatik olarak birleştirir.',
      },
      {
        index: '04',
        title: 'Virality Brain Ön Kontrolü',
        subtitle: 'Pre-Flight AI Evaluation',
        input: 'Render edilmiş taslak video',
        engine: 'Yerel Claude Code kurulumu üzerinden videoyu kare kare değerlendiren Virality Brain',
        output: '0–100 viralite skoru, tahmini düşüş eğrisi ve saniye bazlı düzeltme reçetesi',
        detail:
          'Video yayına çıkmadan önce sistem kendi ürettiği videoyu eleştirir. Yapay duran geçişleri, zayıf kancaları ve düşüş riski taşıyan saniyeleri işaretleyerek yeniden düzenleme döngüsünü tetikler.',
      },
      {
        index: '05',
        title: 'Trial Reels Testi ve Geri Dönüşüm',
        subtitle: 'Live Sandbox & Content Recycling',
        input: 'Ön kontrolden geçen video + bağlı Instagram hesabı',
        engine: 'Instagram Trial Reels yayın otomasyonu + metrik geri besleme döngüsü',
        output: 'Takipçi dışı test verisi, kazananların ana akışa çıkması ve karusel/varyasyon üretimi',
        detail:
          'Video önce yalnızca takipçi olmayan kitleye gösterilen Trial Reels olarak test edilir. Gerçek izlenme, kaydetme ve paylaşım metrikleri tekrar 1. aşamaya beslenir; kazanan fikirler yeni kancalara ve karusellere çoğaltılır.',
      },
    ],
  },
  pulseboost: {
    id: 'pulseboost',
    name: 'PulseBoost AI (Pulse)',
    domain: 'pulseboost.ai',
    tagline: 'Yayın Öncesi Video Teşhis ve Strateji Platformu',
    paradigm: 'Yükle · Kalibre Et · Düşüşleri Teşhis Et · Revize Et',
    accentHex: '#0F5132',
    imageSrc: '/src/assets/images/editorial_pulseboost_optics_1796494572828.jpg',
    imageAlt: 'PulseBoost AI optik analiz ve teşhis yaklaşımını temsil eden prizma ve kalibrasyon merceği',
    figureCaption: 'Şek. 2 — Çok modlu teşhis merceği: görsel ritim, konuşma akışı ve izleyici tutma kestirimi.',
    summary:
      'YouTube (uzun form ve Shorts), TikTok ve Instagram Reels üreticileri için geliştirilmiş, yayından önce video performansını simüle eden yapay zekâ analiz platformudur. Videoyu kendisi üretmek yerine mevcut kurguyu cerrahi kesinlikte inceler ve izleyici kaybı yaşanacak saniyeleri önceden gösterir.',
    coreStrengths: [
      'Kod bilgisi veya yerel kurulum gerektirmez; iOS uygulaması ve web arayüzünden doğrudan çalışır.',
      'YouTube Uzun, YouTube Shorts, TikTok ve Instagram Reels için platforma ve kategoriye özel kurallar uygular.',
      'Standard, High Standard ve Legendary (1M+ hedefi) olmak üzere 3 farklı analiz derinliği sunar.',
      'Her raporda tam transkript, saniye bazlı düşüş analizi ve tek tıkla Content Studio senaryo revizyonu bulunur.',
    ],
    keyLimitations: [
      'Videoyu otomatik kurgulayıp render etmez; önerilen kesme ve düzenlemeleri üretici kendi editöründe uygular.',
      'Sosyal medya hesaplarına doğrudan otomatik yayınlama veya Trial Reels dağıtımı yapmaz.',
      'Kredi tabanlı abonelik modelinde kullanılmayan krediler bir sonraki fatura dönemine devretmez.',
      'Yüksek hacimli toplu otomasyon yerine tekil videoların kalitesini optimize etmeye odaklanır.',
    ],
    stages: [
      {
        index: '01',
        title: 'Taslak Yükleme veya Bağlantı Aktarımı',
        subtitle: 'Zero-Friction Ingestion',
        input: 'Cihazdan MP4/MOV taslak dosyası veya herkese açık YouTube / TikTok / Reels bağlantısı',
        engine: 'Bulut tabanlı medya alma hattı (iOS App Store uygulaması & Web)',
        output: 'Analize hazır zaman senkronlu video ve ses akışı',
        detail:
          'İçerik üreticisi kurgu yazılımından çıkardığı taslağı yayınlamadan önce telefonundan veya tarayıcısından yükler. İsterse halihazırda yayınlanmış kendi veya rakip videolarını bağlantı yapıştırarak da teşhis edebilir.',
      },
      {
        index: '02',
        title: 'Platform, Kategori ve Derinlik Kalibrasyonu',
        subtitle: 'Context-Aware Rule Selection',
        input: 'Hedef platform + video türü (örn. yemek, kutu açılımı, eğitim) + analiz seviyesi',
        engine: 'Platform algoritması ve kategori ritim profili seçicisi',
        output: 'İçeriğin türüne özel ayarlanmış değerlendirme matrisi',
        detail:
          'Bir kutu açılımı videosunun merak inşa hızı ile bir yemek tarifinin akış beklentisi aynı değildir. Kullanıcı bu aşamada Standard, High Standard veya 1M+ izlenme odaklı Legendary derinliğini seçerek kredi maliyetini önceden görür.',
      },
      {
        index: '03',
        title: 'Çok Modlu Görsel ve Konuşma Taraması',
        subtitle: 'Multimodal Frame + Script Inspection',
        input: 'Video kareleri, görsel tempo değişimleri ve konuşulan ses kanalı',
        engine: '1–3 dakika süren görsel-işitsel yapay zekâ değerlendirme motoru',
        output: 'Kanca gücü, mesaj netliği, ritim yoğunluğu ve görsel yapı verileri',
        detail:
          'Sadece metin dökümüne bakmaz; ekranda görünen çerçeveleme, görsel kanca, tempo kırılımları ve konuşulan senaryonun birbiriyle uyumunu aynı anda puanlar.',
      },
      {
        index: '04',
        title: 'Drop-Off (Düşüş) ve Transkript Raporu',
        subtitle: 'Moment-by-Moment Retention Diagnostics',
        input: 'Çok modlu skor haritası ve zaman kodlu metin akışı',
        engine: 'İzleyici dikkat eğrisi kestirim ve somut öneri üreteci',
        output: 'Zaman damgalı düşüş noktaları, kesilmesi gereken bölümler ve tam transkript',
        detail:
          'Genel geçer bir puan yerine "hangi saniyede izleyicinin sıkılacağını ve neden ayrılacağını" açıklar. Videonun neresinin kısaltılacağını, kancanın nasıl sıkılaştırılacağını ve çağrının (CTA) nasıl güçlendirileceğini listeler.',
      },
      {
        index: '05',
        title: 'Content Studio ve Content Quests',
        subtitle: 'Iteration Workspace & Creator Progression',
        input: 'Analiz raporu + kullanıcının eklediği doküman, görsel veya talimatlar',
        engine: 'Tek tıkla aktarım destekli Content Studio + oyunlaştırılmış ilerleme takipçisi',
        output: 'Revize senaryolar, yeni video fikirleri ve Nano → Mega seviye ilerlemesi',
        detail:
          'Rapor bulguları tek dokunuşla Content Studio alanına gönderilir. Üretici buraya ek görseller veya notlar ekleyerek bir sonraki çekim için revize senaryo üretir; Content Quests ile düzenli analiz alışkanlığını sürdürür.',
      },
    ],
  },
};

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    id: 'core-purpose',
    dimension: 'Temel Amaç ve Konumlandırma',
    category: 'Mimari & AI',
    getripping: 'Otonom kısa video üretim, test ve büyüme hattı (uçtan uca içerik fabrikası).',
    pulseboost: 'Yayın öncesi video performans testi, izleyici tutma teşhisi ve strateji koçu.',
    architecturalNote:
      'Getripping "içeriği benim yerime üret ve dağıt" problemini çözerken, PulseBoost "çektiğim/kurguladığım videoyu yayınlamadan önce nasıl en yüksek tutmaya çıkarırım?" sorusunu yanıtlar.',
  },
  {
    id: 'ai-architecture',
    dimension: 'Yapay Zekâ Çalışma Mimarisi',
    category: 'Mimari & AI',
    getripping: 'Yerel Claude Code ajanları + beceri/iş akışı otomasyonu + Virality Brain değerlendiricisi.',
    pulseboost: 'Bulut tabanlı çok modlu (görüntü + ses/metin) teşhis motoru + platform/kategori kural setleri.',
    architecturalNote:
      'Getripping ajan tabanlı (agentic) bir kod yürütme mimarisine yaslanır; PulseBoost ise tamamen yönetilen bir SaaS/mobil analiz motorudur.',
  },
  {
    id: 'video-production',
    dimension: 'Video Kurgu ve Render Yeteneği',
    category: 'Video Üretimi',
    getripping: 'Evet — hareketli grafik, metin katmanı, dış ses ve isteğe bağlı yüz/HeyGen avatarı ile bitmiş MP4 üretir.',
    pulseboost: 'Hayır — ham veya kurgulanmış videoyu analiz eder; nihai kurgu değişikliğini kullanıcı kendi editöründe yapar.',
    architecturalNote:
      'Bu ayrım iki araç arasındaki en keskin fonksiyonel sınırdır: biri yapım aracı, diğeri kalite kontrol ve optimizasyon aracıdır.',
  },
  {
    id: 'script-generation',
    dimension: 'Senaryo ve Fikir Üretimi',
    category: 'Video Üretimi',
    getripping: 'Takip edilen kazanan hesaplardan psikoloji temelli kanca ve senaryo üretir; karusele dönüştürür.',
    pulseboost: 'Analiz raporunu tek tıkla Content Studio’ya aktararak ek dosya/yönergelerle yeni senaryo ve fikirler yazar.',
    architecturalNote:
      'Getripping senaryoyu rakip verisinden besleyip doğrudan üretime sokar; PulseBoost ise mevcut videonuzun zayıf noktalarına göre revizyon senaryosu oluşturur.',
  },
  {
    id: 'retention-analysis',
    dimension: 'Yayın Öncesi Düşüş (Drop-Off) Analizi',
    category: 'Analiz & Teşhis',
    getripping: 'Virality Brain ile 0–100 skor, saniye bazlı tahmini düşüş eğrisi ve zaman damgalı düzeltme notları.',
    pulseboost: 'Saniye/sahne bazlı düşüş tespiti, kanca/tempo teşhisi, tam transkript ve 3 derinlik seviyesi (Standard / High / Legendary).',
    architecturalNote:
      'İki araç bu noktada kesişir; ancak PulseBoost analiz derinliğini 3 katmana ve içerik kategorilerine (yemek, unboxing vb.) bölerek daha granüler teşhis sunar.',
  },
  {
    id: 'platform-specificity',
    dimension: 'Platform ve Tür Kalibrasyonu',
    category: 'Analiz & Teşhis',
    getripping: 'Instagram Reels ve Trial Reels dinamikleri üzerine yüksek uzmanlaşma.',
    pulseboost: 'YouTube (Uzun & Shorts), TikTok ve Instagram Reels için ayrı algoritma ve kategori beklentileri.',
    architecturalNote:
      'Uzun form YouTube belgesel/eğitim videoları veya çoklu platform yayıncılığı yapıyorsanız PulseBoost’un çoklu kural motoru belirgin avantaj sağlar.',
  },
  {
    id: 'distribution-loop',
    dimension: 'Yayınlama ve Canlı Test Döngüsü',
    category: 'Platform & Erişim',
    getripping: 'Instagram’a planlama/yayınlama, Trial Reels ile takipçi dışı A/B testi ve metrik geri beslemesi.',
    pulseboost: 'Otomatik yayınlama yok; yayın öncesi taslak veya yayın sonrası genel bağlantı üzerinden analiz.',
    architecturalNote:
      'Getripping’in gerçek Instagram etkileşim verilerini tekrar senaryo döngüsüne sokması kapalı devre büyüme avantajı yaratır.',
  },
  {
    id: 'access-environment',
    dimension: 'Erişim Arayüzü ve Teknik Bariyer',
    category: 'Platform & Erişim',
    getripping: 'Web paneli + yerel Claude Code terminal kurulumu gerektirir (orta-yüksek teknik eşik).',
    pulseboost: 'Web uygulaması + iOS (iPhone/iPad) App Store uygulaması; sıfır kod ve hızlı kurulum.',
    architecturalNote:
      'Geliştirici olmayan bireysel içerik üreticileri PulseBoost’u 2 dakikada kullanmaya başlayabilir; Getripping kurulumu teknik konfor gerektirir.',
  },
  {
    id: 'gamification-workflow',
    dimension: 'Süreklilik ve Üretici İş Akışı',
    category: 'Platform & Erişim',
    getripping: 'Çoklu hesap yönetimi, rakip takibi ve içerik geri dönüşüm kuyrukları.',
    pulseboost: 'Content Quests (Nano’dan Mega’ya puanlı seviye sistemi) ve mobil hızlı geri bildirim akışı.',
    architecturalNote:
      'Getripping ajans/SaaS büyüme ekibi disiplinine, PulseBoost ise bireysel içerik üreticisinin yaratıcı ritmine göre kurgulanmıştır.',
  },
  {
    id: 'pricing-model',
    dimension: 'Fiyatlandırma Yapısı',
    category: 'Maliyet',
    getripping: '7 günlük deneme (kart zorunlu), standart Growth planı ~$99/ay (dönemsel farklı katmanlar görülebilir).',
    pulseboost: 'Freemium başlangıç (ücretsiz ilk analiz) + aylık/yıllık kredi yüklemeli abonelik (App Store / Stripe).',
    architecturalNote:
      'Getripping sabit yüksek aylık taban ücretle yüksek hacimli otomasyonu hedefler; PulseBoost düşük giriş maliyetiyle kademeli kredi kullanımına izin verir.',
  },
  {
    id: 'hidden-costs',
    dimension: 'Ek ve Değişken Maliyetler',
    category: 'Maliyet',
    getripping: 'Zorunlu Claude Code aboneliği (Max planı önerilir) ve ajan token tüketimi ayrı faturalanır; avatar için HeyGen eklenebilir.',
    pulseboost: 'Derin analizler (Legendary) ve uzun videolar daha fazla kredi tüketir; kullanılmayan aylık krediler devretmez.',
    architecturalNote:
      'Getripping’in gerçek toplam sahip olma maliyeti yalnızca $99 değildir; Claude Max ($100–$200/ay) ile birlikte toplam bütçe hesaplanmalıdır.',
  },
  {
    id: 'ideal-user',
    dimension: 'En Uygun Kullanıcı Profili',
    category: 'Mimari & AI',
    getripping: 'SaaS kurucuları, bağımsız geliştiriciler, büyüme pazarlamacıları ve yüksek hacimli Reels dağıtım ekipleri.',
    pulseboost: 'YouTube/TikTok/Reels içerik üreticileri, video kurgucular ve kendi kamera önü kalitesini artırmak isteyen markalar.',
    architecturalNote:
      'İki ürün doğrudan birbirini öldüren rakiplerden çok, farklı üretim olgunluklarına hitap eden tamamlayıcı paradigmalardır.',
  },
];

export const DIAGNOSTIC_PRESETS: Record<PulseDepth, DiagnosticPreset> = {
  standard: {
    depth: 'standard',
    label: 'Standard',
    targetAudience: 'Hızlı ön kontrol ve günlük kısa form taslaklar',
    creditIntensity: '1× Temel Kredi',
    processingTime: '~1 dakika',
    focusCriteria: [
      'İlk 3 saniye kanca netliği ve temel açılış temposu',
      'Ses-metin anlaşılırlığı ve ana mesajın korunması',
      'Bariz sessizlik veya uzayan kapanış kesintileri',
    ],
    points: [
      { second: 0, label: '0s', retention: 100 },
      { second: 3, label: '3s', retention: 76, flag: 'Açılış kancası kabul edilebilir; ilk cümle 1 sn kısaltılabilir.' },
      { second: 10, label: '10s', retention: 64 },
      { second: 20, label: '20s', retention: 52, flag: 'Görsel değişim yavaşladı — B-roll önerisi.' },
      { second: 30, label: '30s', retention: 45 },
      { second: 45, label: '45s', retention: 38 },
    ],
  },
  high: {
    depth: 'high',
    label: 'High Standard',
    targetAudience: 'Büyüme odaklı kanallar ve yüksek izlenme hedefli yayınlar',
    creditIntensity: '2× Orta Kredi',
    processingTime: '1–2 dakika',
    focusCriteria: [
      'Görsel-işitsel desen kırıcıların (pattern interrupt) sıklığı',
      'Kategori beklentisine göre anlatı gerilimi ve merak döngüsü',
      'Bölüm bazlı transkript revizyonu ve CTA yerleşim zamanlaması',
    ],
    points: [
      { second: 0, label: '0s', retention: 100 },
      { second: 3, label: '3s', retention: 82, flag: 'Kanca güçlü ancak görsel metin 0.8 sn geç geliyor.' },
      { second: 10, label: '10s', retention: 71 },
      { second: 20, label: '20s', retention: 56, flag: '18–22s arası tekrar eden açıklama düşüş yaratıyor.' },
      { second: 30, label: '30s', retention: 51 },
      { second: 45, label: '45s', retention: 46, flag: 'Kapanış CTA’sı doruk noktasından önce verilmeli.' },
    ],
  },
  legendary: {
    depth: 'legendary',
    label: 'Legendary (1M+ Hedefi)',
    targetAudience: 'Viral eşik (1M+ izlenme) hedefleyen amiral gemisi videolar',
    creditIntensity: '3× Derin Kredi',
    processingTime: '2–3 dakika',
    focusCriteria: [
      'Saniye altı kanca sürtünmesi ve ilk kare görsel kontrast denetimi',
      'Platform algoritmasının paylaşım/kaydetme tetikleyicileriyle uyum',
      'Her düşüş noktası için doğrudan Content Studio yeniden yazım talimatı',
    ],
    points: [
      { second: 0, label: '0s', retention: 100 },
      { second: 3, label: '3s', retention: 88, flag: 'İlk 1.5s açılış hareketi yüksek; ikinci cümlede merak boşluğu ekle.' },
      { second: 10, label: '10s', retention: 79 },
      { second: 20, label: '20s', retention: 69, flag: '20s dönüm noktasında tempo +15% hızlandırılmalı.' },
      { second: 30, label: '30s', retention: 64 },
      { second: 45, label: '45s', retention: 59, flag: 'Döngüsel (loop) kapanış ile tekrar izlenme artırılabilir.' },
    ],
  },
};

export const PLATFORM_CONTEXT_NOTES: Record<RetentionPlatform, { label: string; getrippingFit: string; pulseboostRule: string }> = {
  reels: {
    label: 'Instagram Reels',
    getrippingFit: 'Doğal çalışma alanı: Virality Brain skoru sonrası Trial Reels ile takipçi dışı canlı test yapar.',
    pulseboostRule: 'İlk 2 saniye görsel hareket, kaydetme/paylaşım yoğunluğu ve kısa ritim kırılımlarına göre ölçer.',
  },
  tiktok: {
    label: 'TikTok',
    getrippingFit: 'Doğrudan otomasyon odağı Instagram’dır; render edilen MP4 manuel olarak TikTok’a çapraz yüklenebilir.',
    pulseboostRule: 'Hızlı ilk kare kancası, yüksek izlenme tamamlama oranı (completion rate) ve akıcı konuşma temposunu baz alır.',
  },
  youtube_long: {
    label: 'YouTube Uzun Form',
    getrippingFit: 'Kısa form mimarisi nedeniyle uzun form YouTube yapımları için tasarlanmamıştır.',
    pulseboostRule: 'İlk 30 saniye vaat-doğrulama dengesi, bölüm geçişleri ve uzun soluklu hikâye arkı kurallarını uygular.',
  },
};

export const SOURCES: SourceCitation[] = [
  {
    id: 1,
    publisher: 'getripping.com',
    title: 'Ripping — Automated Instagram Reels & Virality Brain Ürün Dokümantasyonu',
    scope: 'Otonom üretim akışı, Claude Code entegrasyonu, rakip takibi ve karusel geri dönüşümü.',
  },
  {
    id: 2,
    publisher: 'aipuerto.com / hypemyapp.com / soyfelixgo.com',
    title: 'Getripping İncelemeleri, Virality Brain ve Fiyatlandırma Analizleri (2026)',
    scope: '7 günlük deneme, $99/ay Growth planı, harici Claude Code Max token gereksinimi ve Trial Reels kullanımı.',
  },
  {
    id: 3,
    publisher: 'pulseboost.ai',
    title: 'Pulse AI Video Analyzer — Platform Kuralları, Content Studio ve Analiz Seviyeleri',
    scope: 'Yayın öncesi test, Standard / High Standard / Legendary seviyeleri, kredi politikası ve Content Studio.',
  },
  {
    id: 4,
    publisher: 'Apple App Store (Pulse AI)',
    title: 'Pulse — iOS Uygulama Özellikleri, Drop-Off Analizi ve Content Quests',
    scope: 'MP4/MOV yükleme, bağlantı analizi, tam transkript, Nano–Mega seviye sistemi ve iOS abonelik modeli.',
  },
];
