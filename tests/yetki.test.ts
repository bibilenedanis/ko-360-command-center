import { describe, it, expect } from "vitest";
import { guardPath } from "../src/lib/auth/guard";
import { filterStudentsForUser, filterRelatedToStudents } from "../src/lib/auth/scope";
import { isRole } from "../src/lib/auth/roles";

const u = (role: any, extra: any = {}) => ({ signedIn: true, userId: "u", role, name: "x", email: "koc@ornek.com", studentIds: [], ...extra }) as any;
const anon = { signedIn: false } as any;
const page = (id: string, coach: string | null) => ({ id, properties: { "Koç E-posta": { type: "email", email: coach } } }) as any;
const rel = (id: string, studentId: string) => ({ id, properties: { Student: { relation: [{ id: studentId }] } } }) as any;

describe("rol yönlendirme", () => {
  it("giriş yapmamış kullanıcı giriş sayfasına gider", () => {
    expect(guardPath("/", anon)).toBe("/sign-in");
    expect(guardPath("/students/abc", anon)).toBe("/sign-in");
  });
  it("veli rapor linki ve giriş sayfaları herkese açık", () => {
    expect(guardPath("/veli/rapor/1", anon)).toBeNull();
    expect(guardPath("/sign-in", anon)).toBeNull();
  });
  it("öğrenci koç ekranlarına giremez", () => {
    for (const p of ["/", "/students", "/students/x", "/raporlar", "/yonetim", "/veli-paneli", "/sessions/x"]) expect(guardPath(p, u("student"))).toBe("/ogrenci");
    expect(guardPath("/ogrenci", u("student"))).toBeNull();
  });
  it("veli koç ve öğrenci ekranlarına giremez", () => {
    for (const p of ["/", "/students/x", "/ogrenci", "/raporlar"]) expect(guardPath(p, u("parent"))).toBe("/veli-paneli");
    expect(guardPath("/veli-paneli", u("parent"))).toBeNull();
  });
  it("koç yönetime ve Notion test sayfalarına giremez", () => {
    expect(guardPath("/yonetim", u("coach"))).toBe("/yetkisiz");
    expect(guardPath("/notion-test", u("coach"))).toBe("/yetkisiz");
    expect(guardPath("/students", u("coach"))).toBeNull();
    expect(guardPath("/ogrenci", u("coach"))).toBe("/");
  });
  it("rolsüz kullanıcı yetkisiz sayfasına gider", () => {
    expect(guardPath("/", u(null))).toBe("/yetkisiz");
  });
  it("yönetici her koç ekranına girer", () => {
    for (const p of ["/", "/yonetim", "/students/x"]) expect(guardPath(p, u("admin"))).toBeNull();
  });
});

describe("öğrenci kapsamı", () => {
  const pages = [page("aaaa-1", "koc@ornek.com"), page("bbbb-2", "baska@ornek.com"), page("cccc-3", null)];
  it("koç yalnız kendi öğrencilerini görür", () => {
    expect(filterStudentsForUser(pages, u("coach")).map((p) => p.id)).toEqual(["aaaa-1"]);
  });
  it("koç e-postası büyük/küçük harften etkilenmez", () => {
    expect(filterStudentsForUser(pages, u("coach", { email: "KOC@ornek.com" })).length).toBe(1);
  });
  it("öğrenci ve veli yalnız bağlı öğrenciyi görür (tire farkı önemsiz)", () => {
    expect(filterStudentsForUser(pages, u("student", { studentIds: ["bbbb2"] })).map((p) => p.id)).toEqual(["bbbb-2"]);
    expect(filterStudentsForUser(pages, u("parent", { studentIds: [] }))).toEqual([]);
  });
  it("yönetici hepsini, anonim hiçbirini görmez", () => {
    expect(filterStudentsForUser(pages, u("admin")).length).toBe(3);
    expect(filterStudentsForUser(pages, anon)).toEqual([]);
    expect(filterStudentsForUser(pages, u(null))).toEqual([]);
  });
  it("ilişkili kayıtlar yalnız kapsamdaki öğrenciye ait olanlar", () => {
    const items = [rel("t1", "aaaa-1"), rel("t2", "bbbb-2")];
    expect(filterRelatedToStudents(items, new Set(["aaaa-1"])).map((p) => p.id)).toEqual(["t1"]);
    expect(filterRelatedToStudents(items, new Set())).toEqual([]);
  });
});

describe("roller", () => {
  it("bilinmeyen rol kabul edilmez", () => {
    expect(isRole("admin")).toBe(true);
    expect(isRole("superadmin")).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });
});
