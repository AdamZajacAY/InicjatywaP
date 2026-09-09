import { describe, it, expect } from "vitest";
import { validateNip, normalizeNip, validatePhone, validateEmail, validateName } from "@/lib/validators";

describe("NIP validation", () => {
  it("accepts valid NIP — GUS (5261040828)", () => {
    expect(validateNip("5261040828")).toBe(true);
  });

  it("accepts NIP with spaces and dashes", () => {
    expect(validateNip("526-104-08-28")).toBe(true);
  });

  it("rejects NIP with wrong checksum", () => {
    expect(validateNip("5261040829")).toBe(false);
  });

  it("rejects NIP shorter than 10 digits", () => {
    expect(validateNip("123456789")).toBe(false);
  });

  it("rejects NIP with letters", () => {
    expect(validateNip("526104082X")).toBe(false);
  });

  it("rejects NIP with bad checksum (digit off by 1)", () => {
    // 5261040828 is valid; 5261040827 has wrong checksum
    expect(validateNip("5261040827")).toBe(false);
  });
});

describe("normalizeNip", () => {
  it("strips spaces and dashes", () => {
    expect(normalizeNip("526-104-08-28")).toBe("5261040828");
  });

  it("returns null for non-10-digit strings", () => {
    expect(normalizeNip("abc")).toBeNull();
  });
});

describe("Phone validation", () => {
  it("accepts Polish mobile +48 format", () => {
    expect(validatePhone("+48 600 100 200")).toBe(true);
  });

  it("accepts 9-digit format without prefix", () => {
    expect(validatePhone("600100200")).toBe(true);
  });

  it("accepts format with dashes", () => {
    expect(validatePhone("600-100-200")).toBe(true);
  });

  it("rejects numbers starting with 0", () => {
    expect(validatePhone("0600100200")).toBe(false);
  });

  it("rejects too short numbers", () => {
    expect(validatePhone("12345")).toBe(false);
  });
});

describe("Email validation", () => {
  it("accepts standard email", () => {
    expect(validateEmail("jan@inicjatywaprojektowa.pl")).toBe(true);
  });

  it("rejects email without @", () => {
    expect(validateEmail("notanemail")).toBe(false);
  });

  it("rejects email without TLD", () => {
    expect(validateEmail("jan@firma")).toBe(false);
  });
});

describe("Name validation", () => {
  it("accepts Polish name", () => {
    expect(validateName("Katarzyna Zielińska")).toBe(true);
  });

  it("accepts hyphenated surname", () => {
    expect(validateName("Anna Kowalska-Nowak")).toBe(true);
  });

  it("rejects name with digits", () => {
    expect(validateName("Jan2Kowalski")).toBe(false);
  });

  it("rejects single character", () => {
    expect(validateName("J")).toBe(false);
  });

  it("rejects name with special chars", () => {
    expect(validateName("Jan@Kowalski")).toBe(false);
  });
});
