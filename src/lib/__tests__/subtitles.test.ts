import { describe, expect, it } from "vitest";
import { parseVtt, resolveSubtitleChoice, subtitlePath, transcriptTrack, transcriptWindow, type SubtitleTrack } from "../subtitles";

const track = (language: "fr" | "en", over: Partial<SubtitleTrack> = {}): SubtitleTrack => ({ language, label: language === "fr" ? "Français" : "English", auto: true, translated: false, url: `/api/v1/teachings/t1/subtitles/${language}.vtt`, ...over });

describe("parseVtt", () => {
  const vtt = `\uFEFFWEBVTT - titre

NOTE un commentaire
sur deux lignes

STYLE
::cue { color: red }

intro
00:00:01.000 --> 00:00:03.500 align:start position:0%
<v Pasteur>Bonjour &amp; bienvenue</v>
deuxième ligne

01:02.250 --> 01:04.000
<c.yellow>Suite</c>

00:00:09.000 --> 00:00:08.000
inversé

00:00:10,000 --> 01:00:00.5
virgule et heures
`;
  it("lit les lignes, ignore en-tête, notes, styles, identifiants, balises et réglages", () => {
    expect(parseVtt(vtt)).toEqual([
      { start: 1, end: 3.5, text: "Bonjour & bienvenue\ndeuxième ligne" },
      { start: 62.25, end: 64, text: "Suite" },
      { start: 10, end: 3600.5, text: "virgule et heures" },
    ].sort((a, b) => a.start - b.start));
  });
  it("tolère CRLF et un fichier vide", () => {
    expect(parseVtt("WEBVTT\r\n\r\n00:00:01.000 --> 00:00:02.000\r\nA\r\n")).toEqual([{ start: 1, end: 2, text: "A" }]);
    expect(parseVtt("")).toEqual([]);
  });
});

describe("transcriptWindow", () => {
  const cues = [
    { start: 1, end: 2, text: "a" },
    { start: 3, end: 4, text: "b" },
    { start: 5, end: 6, text: "c" },
    { start: 7, end: 8, text: "d" },
  ];
  it("ligne en cours et deux suivantes", () => {
    expect(transcriptWindow(cues, 3.5).current?.text).toBe("b");
    expect(transcriptWindow(cues, 3.5).next.map((c) => c.text)).toEqual(["c", "d"]);
  });
  it("entre deux lignes : rien en cours, les suivantes restent", () => {
    const w = transcriptWindow(cues, 2.5);
    expect(w.current).toBeNull();
    expect(w.next.map((c) => c.text)).toEqual(["c", "d"].slice(0, 0).concat(["b", "c"]));
  });
  it("avant le début et après la fin", () => {
    expect(transcriptWindow(cues, 0).current).toBeNull();
    expect(transcriptWindow(cues, 0).next.map((c) => c.text)).toEqual(["a", "b"]);
    expect(transcriptWindow(cues, 99)).toEqual({ current: null, next: [] });
  });
});

describe("resolveSubtitleChoice", () => {
  const both = [track("fr"), track("en", { translated: true })];
  it("sans piste : désactivés", () => expect(resolveSubtitleChoice([], "fr", "en", "en")).toBe("off"));
  it("message dans une autre langue que le site et piste existante : activés dans la langue du site", () => {
    expect(resolveSubtitleChoice(both, "fr", "en", null)).toBe("en");
    expect(resolveSubtitleChoice(both, "en", "fr", null)).toBe("fr");
  });
  it("même langue ou piste absente : désactivés", () => {
    expect(resolveSubtitleChoice(both, "fr", "fr", null)).toBe("off");
    expect(resolveSubtitleChoice([track("fr")], "fr", "en", null)).toBe("off");
  });
  it("le choix mémorisé l'emporte, s'il existe encore", () => {
    expect(resolveSubtitleChoice(both, "fr", "en", "off")).toBe("off");
    expect(resolveSubtitleChoice(both, "fr", "fr", "en")).toBe("en");
    expect(resolveSubtitleChoice([track("fr")], "en", "fr", "en")).toBe("fr");
  });
});

describe("transcriptTrack et chemin", () => {
  it("choix actif, sinon langue du site, sinon première", () => {
    const both = [track("fr"), track("en")];
    expect(transcriptTrack(both, "en", "fr")?.language).toBe("en");
    expect(transcriptTrack(both, "off", "en")?.language).toBe("en");
    expect(transcriptTrack([track("fr")], "off", "en")?.language).toBe("fr");
    expect(transcriptTrack([], "off", "en")).toBeNull();
  });
  it("adresse de l'API → chemin du BFF", () => {
    expect(subtitlePath("/api/v1/teachings/t1/subtitles/fr.vtt")).toBe("teachings/t1/subtitles/fr.vtt");
  });
});
