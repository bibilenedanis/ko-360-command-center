/**
 * Deneme kataloğu: sınav türleri, dersler, standart soru sayıları ve konu listeleri.
 * Net hesabı: LGS'de 3 yanlış 1 doğruyu, TYT/AYT'de 4 yanlış 1 doğruyu götürür.
 * Konular: LGS için MEB 2026-2027 8. sınıf yıllık planları; TYT/AYT için ÖSYM 2026 YKS kılavuzunun esas aldığı MEB kazanım belgesi (TYT/AYT ayrımı yerleşik uygulamaya göre). 2027 belgeleri çıkınca yeniden karşılaştırılmalı.
 * TYT/AYT'de Matematik satırı geometriyi de kapsar (40 soru); geometri konuları "Geometri: " önekiyle listelenir.
 */
import { MAARIF_TOPICS } from "./maarif";

export const EXAM_KINDS = ["LGS", "TYT", "AYT"] as const;
export type ExamKind = (typeof EXAM_KINDS)[number];

export interface ExamSubjectDef {
  name: string;
  questions: number;
  topics: string[];
}

export const EXAM_CATALOG: Record<ExamKind, ExamSubjectDef[]> = {
  LGS: [
    { name: "Türkçe", questions: 20, topics: ["Sözcükte Anlam", "Cümlede Anlam", "Paragraf", "Söz Sanatları", "Anlatım Biçimleri ve Düşünceyi Geliştirme Yolları", "Metin Türleri", "Grafik, Tablo ve Görsel Yorumlama", "Sözel Mantık", "Fiilimsiler", "Cümlenin Ögeleri", "Fiilde Çatı", "Cümle Türleri", "Anlatım Bozuklukları", "Yazım Kuralları", "Noktalama İşaretleri"] },
    { name: "Matematik", questions: 20, topics: ["Çarpanlar ve Katlar", "Üslü İfadeler", "Kareköklü İfadeler", "Veri Analizi", "Basit Olayların Olma Olasılığı", "Cebirsel İfadeler ve Özdeşlikler", "Doğrusal Denklemler", "Eşitsizlikler", "Üçgenler", "Eşlik ve Benzerlik", "Dönüşüm Geometrisi", "Geometrik Cisimler"] },
    { name: "Fen Bilimleri", questions: 20, topics: ["Mevsimler ve İklim", "DNA ve Genetik Kod", "Kalıtım", "Mutasyon ve Modifikasyon", "Adaptasyon", "Biyoteknoloji", "Basınç", "Periyodik Sistem", "Fiziksel ve Kimyasal Değişimler", "Kimyasal Tepkimeler", "Asitler ve Bazlar", "Maddenin Isı ile Etkileşimi", "Türkiye'de Kimya Endüstrisi", "Basit Makineler", "Besin Zinciri ve Enerji Akışı", "Fotosentez ve Solunum", "Madde Döngüleri ve Çevre Sorunları", "Sürdürülebilir Kalkınma", "Elektrik Yükleri ve Elektriklenme", "Elektrik Enerjisinin Dönüşümü"] },
    { name: "T.C. İnkılap Tarihi", questions: 10, topics: ["Bir Kahraman Doğuyor", "Milli Uyanış", "Ya İstiklal Ya Ölüm", "Atatürk İlkeleri", "Siyasi Alanda Gelişmeler", "Hukuk Alanında Gelişmeler", "Eğitim ve Kültür Alanındaki İnkılaplar", "Toplumsal Alanda İnkılaplar", "Ekonomi Alanındaki Gelişmeler", "Demokratikleşme Çabaları", "Atatürk Dönemi Türk Dış Politikası", "Atatürk'ün Ölümü ve Sonrası"] },
    { name: "Din Kültürü", questions: 10, topics: ["Kader İnancı", "İnsanın İradesi ve Kader", "Kaderle İlgili Kavramlar", "Zekat ve Sadaka", "Din ve Hayat", "Hz. Muhammed'in Örnekliği", "Kur'an-ı Kerim ve Özellikleri", "İslam Dininin Temel Kaynakları", "Peygamberler (Hz. Musa, Hz. Şuayb, Hz. Yusuf, Hz. Nuh)", "Sure ve Ayetler (Ayetelkürsi, Maun, Asr, Kureyş)"] },
    { name: "İngilizce", questions: 10, topics: ["Friendship", "Teen Life", "In the Kitchen", "On the Phone", "The Internet", "Adventures", "Tourism", "Chores", "Science", "Natural Forces"] },
  ],
  TYT: [
    { name: "Türkçe", questions: 40, topics: ["Sözcükte Anlam", "Cümlede Anlam", "Paragraf", "Ses Bilgisi", "Sözcükte Yapı", "Yazım Kuralları", "Noktalama İşaretleri", "İsimler", "Sıfatlar", "Zamirler", "Zarflar", "Edat-Bağlaç-Ünlem", "Fiiller (Kip, Kişi, Yapı)", "Ek Fiil", "Fiilimsiler", "Fiilde Çatı", "Cümle Ögeleri", "Cümle Türleri", "Anlatım Bozukluğu"] },
    { name: "Tarih", questions: 5, topics: ["Tarih ve Zaman", "İnsanlığın İlk Dönemleri", "Orta Çağ'da Dünya", "İlk ve Orta Çağlarda Türk Dünyası", "İslam Medeniyetinin Doğuşu", "Türklerin İslamiyet'i Kabulü ve İlk Türk İslam Devletleri", "Yerleşme ve Devletleşme Sürecinde Selçuklu Türkiye'si", "Beylikten Devlete Osmanlı Siyaseti", "Osmanlı Kuruluş Dönemi Medeniyeti ve Askerî Yapı", "Dünya Gücü Osmanlı", "Osmanlı Merkez Teşkilatı ve Toplum Düzeni", "Değişen Dünya Dengeleri Karşısında Osmanlı (1595-1774)", "Değişim Çağında Avrupa ve Osmanlı", "Uluslararası İlişkilerde Denge Stratejisi (1774-1914)", "Devrimler Çağında Devlet-Toplum İlişkileri", "19. ve 20. Yüzyılda Sosyo-Ekonomik Hayat", "20. Yüzyıl Başlarında Osmanlı Devleti ve Dünya", "Milli Mücadele", "Atatürkçülük ve Türk İnkılabı"] },
    { name: "Coğrafya", questions: 5, topics: ["Doğa ve İnsan", "Dünya'nın Şekli ve Hareketleri", "Coğrafi Konum", "Harita Bilgisi", "İklim Bilgisi", "Türkiye'nin İklimi", "Yerleşmeler", "Bölgeler ve Ülkeler", "İnsanın Doğal Çevreyi Kullanımı", "Yerin Yapısı ve İç Kuvvetler", "Dış Kuvvetler", "Türkiye'nin Yer Şekilleri", "Su Kaynakları", "Topraklar", "Bitki Örtüsü", "Nüfus", "Göç", "Ekonomik Faaliyetler", "Uluslararası Ulaşım Hatları", "Doğal Afetler"] },
    { name: "Felsefe", questions: 5, topics: ["Felsefeyi Tanıma", "Felsefe ile Düşünme", "Varlık Felsefesi", "Bilgi Felsefesi", "Bilim Felsefesi", "Ahlak Felsefesi", "Din Felsefesi", "Siyaset Felsefesi", "Sanat Felsefesi"] },
    { name: "Din Kültürü", questions: 5, topics: ["Bilgi ve İnanç", "Din ve İslam", "İslam ve İbadet", "Gençlik ve Değerler", "Gönül Coğrafyamız", "Allah İnsan İlişkisi", "Hz. Muhammed ve Gençlik", "Din ve Hayat", "Ahlaki Tutum ve Davranışlar", "İslam Düşüncesinde Yorumlar"] },
    { name: "Matematik", questions: 40, topics: ["Temel Kavramlar", "Sayı Basamakları", "Bölünebilme ve EBOB-EKOK", "Rasyonel Sayılar", "Birinci Dereceden Denklem ve Eşitsizlikler", "Mutlak Değer", "Üslü Sayılar", "Köklü Sayılar", "Çarpanlara Ayırma", "Oran-Orantı", "Problemler", "Mantık", "Kümeler", "Fonksiyonlar", "Polinomlar", "Permütasyon-Kombinasyon-Olasılık", "Veri ve İstatistik", "Geometri: Doğruda ve Üçgende Açılar", "Geometri: Özel Üçgenler", "Geometri: Üçgende Alan", "Geometri: Üçgende Benzerlik", "Geometri: Çokgenler ve Dörtgenler", "Geometri: Çember ve Daire", "Geometri: Analitik Geometri", "Geometri: Katı Cisimler"] },
    { name: "Fizik", questions: 7, topics: ["Fizik Bilimine Giriş", "Madde ve Özellikleri", "Hareket ve Kuvvet", "İş Güç ve Enerji", "Isı ve Sıcaklık", "Elektrostatik", "Elektrik ve Manyetizma", "Basınç", "Sıvıların Kaldırma Kuvveti", "Dalgalar", "Optik"] },
    { name: "Kimya", questions: 7, topics: ["Kimya Bilimi", "Atom ve Periyodik Sistem", "Kimyasal Türler Arası Etkileşimler", "Maddenin Halleri", "Doğa ve Kimya", "Kimyanın Temel Kanunları ve Mol", "Kimyasal Tepkimeler ve Hesaplamalar", "Karışımlar", "Asitler Bazlar ve Tuzlar", "Kimya Her Yerde"] },
    { name: "Biyoloji", questions: 6, topics: ["Canlıların Ortak Özellikleri", "Canlıların Temel Bileşenleri", "Hücre ve Organelleri", "Canlıların Sınıflandırılması", "Mitoz ve Eşeysiz Üreme", "Mayoz ve Eşeyli Üreme", "Kalıtım", "Ekosistem Ekolojisi", "Güncel Çevre Sorunları"] },
  ],
  AYT: [
    { name: "Edebiyat", questions: 24, topics: ["Anlam Bilgisi (Sözcük, Cümle, Paragraf)", "Güzel Sanatlar ve Edebiyat", "Şiir Bilgisi", "Edebi Sanatlar", "Edebi Türler (Hikâye, Roman, Tiyatro)", "Öğretici Metinler (Deneme, Makale, Söylev vb.)", "İslamiyet Öncesi Türk Edebiyatı", "Geçiş Dönemi Türk Edebiyatı", "Halk Edebiyatı", "Divan Edebiyatı", "Tanzimat Edebiyatı", "Servet-i Fünun Edebiyatı", "Fecr-i Ati Edebiyatı", "Milli Edebiyat", "Cumhuriyet Dönemi Şiiri", "Cumhuriyet Dönemi Hikâye ve Romanı", "Cumhuriyet Dönemi Tiyatrosu", "Edebi Akımlar", "Dünya Edebiyatı"] },
    { name: "Tarih", questions: 21, topics: ["Tarih ve Zaman", "İnsanlığın İlk Dönemleri", "Orta Çağ'da Dünya", "İlk ve Orta Çağlarda Türk Dünyası", "İslam Medeniyetinin Doğuşu", "Türklerin İslamiyet'i Kabulü ve İlk Türk İslam Devletleri", "Yerleşme ve Devletleşme Sürecinde Selçuklu Türkiye'si", "Beylikten Devlete Osmanlı Siyaseti", "Osmanlı Kuruluş Dönemi Medeniyeti ve Askerî Yapı", "Dünya Gücü Osmanlı", "Osmanlı Merkez Teşkilatı ve Toplum Düzeni", "Değişen Dünya Dengeleri Karşısında Osmanlı (1595-1774)", "Değişim Çağında Avrupa ve Osmanlı", "Uluslararası İlişkilerde Denge Stratejisi (1774-1914)", "Devrimler Çağında Devlet-Toplum İlişkileri", "19. ve 20. Yüzyılda Sosyo-Ekonomik Hayat", "20. Yüzyıl Başlarında Osmanlı Devleti ve Dünya", "Milli Mücadele", "Atatürkçülük ve Türk İnkılabı", "İki Savaş Arasındaki Dönemde Türkiye ve Dünya", "II. Dünya Savaşı Sürecinde Türkiye ve Dünya", "II. Dünya Savaşı Sonrasında Türkiye ve Dünya", "Toplumsal Devrim Çağında Dünya ve Türkiye", "21. Yüzyılın Eşiğinde Türkiye ve Dünya"] },
    { name: "Coğrafya", questions: 17, topics: ["Biyoçeşitlilik ve Ekosistem", "Madde Döngüleri ve Enerji Akışı", "Nüfus Politikaları", "Şehirler ve Etki Alanları", "Türkiye'de Yerleşmeler", "Ekonomik Faaliyetler ve Doğal Kaynaklar", "Türkiye Ekonomisi ve Tarım", "Türkiye'nin Madenleri ve Enerji Kaynakları", "Türkiye'de Sanayi ve Ticaret", "Türkiye'de Ulaşım ve Turizm", "Türkiye'nin İşlevsel Bölgeleri ve Kalkınma Projeleri", "İlk Kültür Merkezleri ve Kültür Bölgeleri", "Ülkeler Arası Etkileşim", "Jeopolitik Konum", "Ülkelerin Gelişmişlik Düzeyleri", "Küresel ve Bölgesel Örgütler", "Ekstrem Doğa Olayları ve Küresel İklim Değişimi", "Çevre ve Toplum", "Çevre Politikaları ve Ortak Miras"] },
    { name: "Felsefe Grubu", questions: 12, topics: ["MÖ 6.–MS 2. Yüzyıl Felsefesi", "MS 2.–15. Yüzyıl Felsefesi", "15.–17. Yüzyıl Felsefesi", "18.–19. Yüzyıl Felsefesi", "20. Yüzyıl Felsefesi", "Mantığa Giriş", "Klasik Mantık", "Mantık ve Dil", "Sembolik Mantık", "Psikoloji Bilimini Tanıma", "Psikolojinin Temel Süreçleri", "Öğrenme Bellek Düşünme", "Ruh Sağlığı", "Sosyolojiye Giriş", "Birey ve Toplum", "Toplumsal Yapı", "Toplumsal Değişme ve Gelişme", "Toplum ve Kültür", "Toplumsal Kurumlar"] },
    { name: "Din Kültürü", questions: 6, topics: ["Dünya ve Ahiret", "Kur'an'a Göre Hz. Muhammed", "Kur'an'da Bazı Kavramlar", "İnançla İlgili Meseleler", "Yahudilik ve Hristiyanlık", "İslam ve Bilim", "Anadolu'da İslam", "İslam Düşüncesinde Tasavvufi Yorumlar", "Güncel Dini Meseleler", "Hint ve Çin Dinleri"] },
    { name: "Matematik", questions: 40, topics: ["Fonksiyonlar", "Polinomlar", "İkinci Dereceden Denklemler", "Karmaşık Sayılar", "Parabol", "Fonksiyonlarda Uygulamalar", "Denklem ve Eşitsizlik Sistemleri", "Permütasyon Kombinasyon Binom", "Olasılık", "Logaritma", "Diziler", "Trigonometri", "Limit ve Süreklilik", "Türev", "İntegral", "Geometri: Doğruda ve Üçgende Açılar", "Geometri: Özel Üçgenler", "Geometri: Üçgende Alan ve Benzerlik", "Geometri: Çokgenler ve Dörtgenler", "Geometri: Çember ve Daire", "Geometri: Noktanın ve Doğrunun Analitiği", "Geometri: Dönüşüm Geometrisi", "Geometri: Çemberin Analitik İncelenmesi", "Geometri: Katı Cisimler"] },
    { name: "Fizik", questions: 14, topics: ["Vektörler", "Bağıl Hareket", "Newton'ın Hareket Yasaları", "Bir Boyutta Sabit İvmeli Hareket", "İki Boyutta Hareket (Atışlar)", "İş Güç Enerji", "İtme ve Çizgisel Momentum", "Tork", "Denge ve Kütle Merkezi", "Basit Makineler", "Elektriksel Kuvvet ve Elektrik Alan", "Elektriksel Potansiyel", "Paralel Levhalar ve Sığaçlar", "Manyetizma ve Elektromanyetik İndüksiyon", "Alternatif Akım ve Transformatörler", "Çembersel Hareket", "Dönerek Öteleme ve Açısal Momentum", "Kütle Çekim ve Kepler Kanunları", "Basit Harmonik Hareket", "Dalga Mekaniği", "Elektromanyetik Dalgalar", "Atom Fiziği ve Radyoaktivite", "Modern Fizik", "Modern Fiziğin Teknolojideki Uygulamaları"] },
    { name: "Kimya", questions: 13, topics: ["Modern Atom Teorisi", "Gazlar", "Sıvı Çözeltiler ve Çözünürlük", "Kimyasal Tepkimelerde Enerji", "Kimyasal Tepkimelerde Hız", "Kimyasal Tepkimelerde Denge", "Asit-Baz Dengesi", "Çözünürlük Dengesi", "Kimya ve Elektrik", "Karbon Kimyasına Giriş", "Organik Bileşikler", "Enerji Kaynakları ve Bilimsel Gelişmeler"] },
    { name: "Biyoloji", questions: 13, topics: ["Sinir Sistemi", "Endokrin Sistem", "Duyu Organları", "Destek ve Hareket Sistemi", "Sindirim Sistemi", "Dolaşım ve Bağışıklık Sistemi", "Solunum Sistemi", "Üriner Sistem", "Üreme Sistemi ve Embriyonik Gelişim", "Komünite ve Popülasyon Ekolojisi", "Genden Proteine", "Fotosentez ve Kemosentez", "Hücresel Solunum", "Bitki Biyolojisi", "Canlılar ve Çevre"] },
  ],
};

/**
 * Konu listesinin dayandığı öğretim programı.
 * 2026-27'de Maarif Modeli 5, 6, 7 ve hazırlık, 9, 10, 11. sınıflarda; 8. ve 12. sınıflar 2018 programıyla okuyor (MEB).
 * Bu yüzden LGS 2027 ve YKS 2027 adayları (8., 12. sınıf, mezun) mevcut listeyi; daha küçük sınıflar Maarif listesini görür.
 * "all": iki listenin birleşimi (kayıt doğrulama ve yayın şablonları için).
 */
export const CURRICULA = ["2018", "maarif"] as const;
export type Curriculum = (typeof CURRICULA)[number];
export type CurriculumOrAll = Curriculum | "all";

export const CURRICULUM_LABEL: Record<Curriculum, string> = {
  "2018": "Mevcut program",
  maarif: "Maarif Modeli",
};

const MAARIF_GRADES = new Set([5, 6, 7, 9, 10, 11]);

/** Öğrencinin sınıfından konu programı. Sınıf bilinmiyorsa veya mezunsa mevcut program. */
export function curriculumForGrade(grade: string | null | undefined): Curriculum {
  if (!grade) return "2018";
  if (/haz[ıi]rl[ıi]k/i.test(grade)) return "maarif";
  const n = Number.parseInt(grade, 10);
  return MAARIF_GRADES.has(n) ? "maarif" : "2018";
}

function maarifTopics(kind: ExamKind, name: string): string[] | undefined {
  const t = MAARIF_TOPICS[kind]?.[name];
  return t && t.length ? t : undefined;
}

/** Sınav türünün dersleri, seçilen programın konularıyla. Maarif'te listesi olmayan ders mevcut listeyle kalır. */
export function catalog(kind: ExamKind, cur: CurriculumOrAll = "2018"): ExamSubjectDef[] {
  if (cur === "2018") return EXAM_CATALOG[kind];
  return EXAM_CATALOG[kind].map((s) => {
    const m = maarifTopics(kind, s.name);
    if (!m) return s;
    return { ...s, topics: cur === "maarif" ? m : [...new Set([...s.topics, ...m])] };
  });
}

/** Bu ders için iki programdaki tüm konular (kayıtlı denemeleri doğrularken). */
export function knownTopics(kind: ExamKind, name: string): string[] {
  return catalog(kind, "all").find((s) => s.name === name)?.topics ?? [];
}

export const WRONG_PER_PENALTY: Record<ExamKind, number> = { LGS: 3, TYT: 4, AYT: 4 };

export function isExamKind(v: unknown): v is ExamKind {
  return typeof v === "string" && (EXAM_KINDS as readonly string[]).includes(v);
}

export function subjectDef(kind: ExamKind, name: string, cur: CurriculumOrAll = "2018"): ExamSubjectDef | undefined {
  return catalog(kind, cur).find((s) => s.name === name);
}

export function calcNet(kind: ExamKind, correct: number, wrong: number): number {
  return Math.round((correct - wrong / WRONG_PER_PENALTY[kind]) * 100) / 100;
}
