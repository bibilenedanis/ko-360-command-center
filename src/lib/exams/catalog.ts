/**
 * Deneme kataloğu: sınav türleri, dersler, standart soru sayıları ve konu listeleri.
 * Net hesabı: LGS'de 3 yanlış 1 doğruyu, TYT/AYT'de 4 yanlış 1 doğruyu götürür.
 * TYT/AYT'de Matematik satırı geometriyi de kapsar (40 soru); geometri konuları "Geometri: " önekiyle listelenir.
 */
export const EXAM_KINDS = ["LGS", "TYT", "AYT"] as const;
export type ExamKind = (typeof EXAM_KINDS)[number];

export interface ExamSubjectDef {
  name: string;
  questions: number;
  topics: string[];
}

export const EXAM_CATALOG: Record<ExamKind, ExamSubjectDef[]> = {
  LGS: [
    { name: "Türkçe", questions: 20, topics: ["Sözcükte Anlam", "Cümlede Anlam", "Paragraf", "Söz Sanatları", "Fiilimsiler", "Cümlenin Ögeleri", "Fiilde Çatı", "Cümle Türleri", "Yazım Kuralları", "Noktalama İşaretleri", "Metin Türleri", "Sözel Mantık"] },
    { name: "Matematik", questions: 20, topics: ["Çarpanlar ve Katlar", "Üslü İfadeler", "Kareköklü İfadeler", "Veri Analizi", "Basit Olayların Olma Olasılığı", "Cebirsel İfadeler ve Özdeşlikler", "Doğrusal Denklemler", "Eşitsizlikler", "Üçgenler", "Eşlik ve Benzerlik", "Dönüşüm Geometrisi", "Geometrik Cisimler"] },
    { name: "Fen Bilimleri", questions: 20, topics: ["Mevsimler ve İklim", "DNA ve Genetik Kod", "Kalıtım", "Mutasyon ve Modifikasyon", "Adaptasyon", "Biyoteknoloji", "Basınç", "Periyodik Sistem", "Fiziksel ve Kimyasal Değişimler", "Kimyasal Tepkimeler", "Asitler ve Bazlar", "Maddenin Isı ile Etkileşimi", "Basit Makineler", "Besin Zinciri ve Enerji Akışı", "Elektrik Yükleri ve Elektrik Enerjisi"] },
    { name: "T.C. İnkılap Tarihi", questions: 10, topics: ["Bir Kahraman Doğuyor", "Milli Uyanış", "Ya İstiklal Ya Ölüm", "Atatürkçülük ve Çağdaşlaşan Türkiye", "Siyasi ve Toplumsal İnkılaplar", "Eğitim ve Kültür Alanındaki İnkılaplar", "Ekonomi Alanındaki İnkılaplar", "Atatürk Dönemi Türk Dış Politikası", "Atatürk'ün Ölümü ve İkinci Dünya Savaşı"] },
    { name: "Din Kültürü", questions: 10, topics: ["Kader İnancı", "Kaderle İlgili Kavramlar", "Zekat ve Sadaka", "Din ve Hayat", "Hz. Muhammed'in Örnekliği", "Kur'an-ı Kerim ve Özellikleri", "İslam Dininin Temel Kaynakları", "Paylaşma ve Yardımlaşma"] },
    { name: "İngilizce", questions: 10, topics: ["Friendship", "Teen Life", "In the Kitchen", "On the Phone", "The Internet", "Adventures", "Tourism", "Chores", "Science", "Natural Forces"] },
  ],
  TYT: [
    { name: "Türkçe", questions: 40, topics: ["Sözcükte Anlam", "Cümlede Anlam", "Paragraf", "Ses Bilgisi", "Sözcükte Yapı", "Yazım Kuralları", "Noktalama İşaretleri", "İsimler", "Sıfatlar", "Zamirler", "Zarflar", "Edat-Bağlaç-Ünlem", "Fiiller ve Fiilimsi", "Fiilde Çatı", "Cümle Ögeleri", "Cümle Türleri", "Anlatım Bozukluğu"] },
    { name: "Tarih", questions: 5, topics: ["Tarih ve Zaman", "İnsanlığın İlk Dönemleri", "Orta Çağ'da Dünya", "İlk ve Orta Çağlarda Türk Dünyası", "İslam Medeniyetinin Doğuşu", "Türklerin İslamiyet'i Kabulü ve İlk Türk İslam Devletleri", "Yerleşme ve Devletleşme Sürecinde Selçuklu Türkiye'si", "Beylikten Devlete Osmanlı Siyaseti", "Dünya Gücü Osmanlı", "Osmanlı Değişim ve Diplomasi", "En Uzun Yüzyıl", "20. Yüzyıl Başlarında Osmanlı Devleti", "Milli Mücadele", "Atatürkçülük ve Türk İnkılabı"] },
    { name: "Coğrafya", questions: 5, topics: ["Doğa ve İnsan", "Dünya'nın Şekli ve Hareketleri", "Coğrafi Konum", "Harita Bilgisi", "İklim Bilgisi", "Yerin Şekillenmesi", "Nüfus ve Yerleşme", "Türkiye'nin Yerşekilleri", "Ekonomik Faaliyetler", "Bölge Kavramı", "Doğal Afetler"] },
    { name: "Felsefe", questions: 5, topics: ["Felsefeyi Tanıma", "Bilgi Felsefesi", "Varlık Felsefesi", "Ahlak Felsefesi", "Sanat Felsefesi", "Din Felsefesi", "Siyaset Felsefesi", "Bilim Felsefesi"] },
    { name: "Din Kültürü", questions: 5, topics: ["Bilgi ve İnanç", "Din ve İslam", "İslam ve İbadet", "Gençlik ve Değerler", "Allah İnsan İlişkisi", "Hz. Muhammed ve Gençlik", "İslam Düşüncesinde Yorumlar", "Dünya ve Ahiret", "Canlılar ve Çevre"] },
    { name: "Matematik", questions: 40, topics: ["Temel Kavramlar", "Sayı Basamakları", "Bölme ve Bölünebilme", "EBOB-EKOK", "Rasyonel Sayılar", "Birinci Dereceden Denklemler", "Basit Eşitsizlikler", "Mutlak Değer", "Üslü Sayılar", "Köklü Sayılar", "Çarpanlara Ayırma", "Oran-Orantı", "Problemler", "Mantık", "Kümeler", "Fonksiyonlar", "Polinomlar", "Permütasyon-Kombinasyon-Olasılık", "Veri ve İstatistik", "Geometri: Doğruda ve Üçgende Açılar", "Geometri: Özel Üçgenler", "Geometri: Üçgende Alan", "Geometri: Üçgende Benzerlik", "Geometri: Çokgenler", "Geometri: Dörtgenler ve Yamuk", "Geometri: Paralelkenar ve Eşkenar Dörtgen", "Geometri: Dikdörtgen ve Kare", "Geometri: Deltoid", "Geometri: Çember ve Daire", "Geometri: Analitik Geometri", "Geometri: Katı Cisimler"] },
    { name: "Fizik", questions: 7, topics: ["Fizik Bilimine Giriş", "Madde ve Özellikleri", "Sıvıların Kaldırma Kuvveti", "Basınç", "Isı ve Sıcaklık", "Hareket ve Kuvvet", "İş Güç ve Enerji", "Elektrik ve Magnetizma", "Dalgalar", "Optik"] },
    { name: "Kimya", questions: 7, topics: ["Kimya Bilimi", "Atom ve Periyodik Sistem", "Kimyasal Türler Arası Etkileşimler", "Maddenin Halleri", "Doğa ve Kimya", "Kimyanın Temel Kanunları ve Mol", "Kimyasal Tepkimeler ve Hesaplamalar", "Karışımlar", "Asitler Bazlar ve Tuzlar", "Kimya Her Yerde"] },
    { name: "Biyoloji", questions: 6, topics: ["Canlıların Ortak Özellikleri", "Canlıların Temel Bileşenleri", "Hücre ve Organelleri", "Canlıların Sınıflandırılması", "Hücre Bölünmeleri", "Üreme Çeşitleri", "Kalıtım", "Ekosistem Ekolojisi", "Güncel Çevre Sorunları"] },
  ],
  AYT: [
    { name: "Edebiyat", questions: 24, topics: ["Güzel Sanatlar ve Edebiyat", "Metinlerin Sınıflandırılması", "Şiir Bilgisi", "Edebi Sanatlar", "İslamiyet Öncesi ve Geçiş Dönemi Türk Edebiyatı", "Halk Edebiyatı", "Divan Edebiyatı", "Tanzimat Edebiyatı", "Servet-i Fünun ve Fecr-i Ati Edebiyatı", "Milli Edebiyat", "Cumhuriyet Dönemi Türk Edebiyatı", "Edebi Akımlar", "Dünya Edebiyatı"] },
    { name: "Tarih", questions: 21, topics: ["Tarih ve Zaman", "İlk Türk Devletleri", "İslam Tarihi", "Türk-İslam Devletleri", "Osmanlı Kurulma ve Yükselme", "Osmanlı Kültür ve Medeniyeti", "Osmanlı Gerileme ve Dağılma", "20. Yüzyıl Başlarında Osmanlı", "Milli Mücadele", "Atatürk İlkeleri ve İnkılaplar", "İki Dünya Savaşı Arasındaki Dönem", "İkinci Dünya Savaşı", "Soğuk Savaş Dönemi", "Yumuşama Dönemi ve Sonrası", "Küreselleşen Dünya"] },
    { name: "Coğrafya", questions: 17, topics: ["Biyomlar", "Şehirler ve Etki Alanları", "Türkiye'de Arazi Kullanımı ve Ekonomi", "Türkiye'nin Madenleri ve Enerji Kaynakları", "Türkiye'de Sanayi ve Ticaret", "Türkiye'de Ulaşım ve Turizm", "Küresel ve Bölgesel Örgütler", "Ülkeler Arası Etkileşim", "Çevre ve Toplum", "Doğal Kaynaklar"] },
    { name: "Felsefe Grubu", questions: 12, topics: ["Mantığa Giriş", "Klasik Mantık", "Mantık ve Dil", "Psikolojinin Tanımı ve Ekoller", "Psikolojik Süreçler", "Öğrenme Bellek Düşünme", "Ruh Sağlığı", "Sosyolojiye Giriş", "Birey ve Toplum", "Toplumsal Yapı ve Değişme", "Kültür ve Kurumlar"] },
    { name: "Din Kültürü", questions: 6, topics: ["Dünya ve Ahiret", "Kur'an'a Göre Hz. Muhammed", "Kur'an'da Bazı Kavramlar", "İslam ve Bilim", "Anadolu'da İslam", "İslam Düşüncesinde Tasavvufi Yorumlar", "Güncel Dini Meseleler", "Yaşayan Dünya Dinleri"] },
    { name: "Matematik", questions: 40, topics: ["Polinomlar", "İkinci Dereceden Denklemler", "Karmaşık Sayılar", "Parabol", "Eşitsizlikler", "Fonksiyonlarda Uygulamalar", "Permütasyon Kombinasyon Binom Olasılık", "Logaritma", "Diziler", "Trigonometri", "Limit ve Süreklilik", "Türev", "İntegral", "Geometri: Doğruda ve Üçgende Açılar", "Geometri: Özel Üçgenler", "Geometri: Çokgenler ve Dörtgenler", "Geometri: Çember ve Daire", "Geometri: Noktanın ve Doğrunun Analitiği", "Geometri: Dönüşüm Geometrisi", "Geometri: Çemberin Analitik İncelenmesi", "Geometri: Katı Cisimler"] },
    { name: "Fizik", questions: 14, topics: ["Vektörler", "Bağıl Hareket", "Newton'ın Hareket Yasaları", "Bir Boyutta ve İki Boyutta Sabit İvmeli Hareket", "İş Güç Enerji", "İtme ve Çizgisel Momentum", "Tork ve Denge", "Kütle ve Ağırlık Merkezi", "Basit Makineler", "Elektriksel Kuvvet ve Potansiyel", "Paralel Levhalar ve Sığaçlar", "Manyetizma ve Elektromanyetik İndüksiyon", "Alternatif Akım ve Transformatörler", "Çembersel Hareket", "Basit Harmonik Hareket", "Dalga Mekaniği", "Atom Fiziği ve Radyoaktivite", "Modern Fizik"] },
    { name: "Kimya", questions: 13, topics: ["Modern Atom Teorisi", "Gazlar", "Sıvı Çözeltiler ve Çözünürlük", "Kimyasal Tepkimelerde Enerji", "Kimyasal Tepkimelerde Hız", "Kimyasal Tepkimelerde Denge", "Asit-Baz Dengesi", "Çözünürlük Dengesi", "Kimya ve Elektrik", "Karbon Kimyasına Giriş", "Organik Bileşikler"] },
    { name: "Biyoloji", questions: 13, topics: ["Sinir Sistemi", "Endokrin Sistem", "Duyu Organları", "Destek ve Hareket Sistemi", "Sindirim Sistemi", "Dolaşım ve Bağışıklık Sistemi", "Solunum Sistemi", "Üriner Sistem", "Üreme Sistemi ve Gelişme", "Genden Proteine", "Canlılarda Enerji Dönüşümleri", "Bitki Biyolojisi", "Canlılar ve Çevre", "Komünite ve Popülasyon Ekolojisi"] },
  ],
};

export const WRONG_PER_PENALTY: Record<ExamKind, number> = { LGS: 3, TYT: 4, AYT: 4 };

export function isExamKind(v: unknown): v is ExamKind {
  return typeof v === "string" && (EXAM_KINDS as readonly string[]).includes(v);
}

export function subjectDef(kind: ExamKind, name: string): ExamSubjectDef | undefined {
  return EXAM_CATALOG[kind].find((s) => s.name === name);
}

export function calcNet(kind: ExamKind, correct: number, wrong: number): number {
  return Math.round((correct - wrong / WRONG_PER_PENALTY[kind]) * 100) / 100;
}
