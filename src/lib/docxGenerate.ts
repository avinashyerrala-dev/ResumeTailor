import "server-only";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import type { ResumeExtract, TailoredResume } from "./schemas";

type DocxInput = {
  contact: ResumeExtract["contact"];
  tailored: TailoredResume;
};

function heading(text: string) {
  return new Paragraph({
    text,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
  });
}

function plain(text: string) {
  return new Paragraph({
    children: [new TextRun({ text })],
    spacing: { after: 100 },
  });
}

function maybe(text: string | null | undefined) {
  return text?.trim() || "";
}

function buildRoleHeader(role: { title: string | null; company: string | null; start: string | null; end: string | null }) {
  const left = [maybe(role.title), maybe(role.company)].filter(Boolean).join(" | ");
  const right = [maybe(role.start), maybe(role.end)].filter(Boolean).join(" - ");
  if (!left && !right) {
    return "";
  }
  if (!right) {
    return left;
  }
  if (!left) {
    return right;
  }
  return `${left} (${right})`;
}

export async function generateDocx(input: DocxInput) {
  const { contact, tailored } = input;
  const paragraphs: Paragraph[] = [];

  if (contact.name) {
    paragraphs.push(
      new Paragraph({
        text: contact.name,
        heading: HeadingLevel.TITLE,
      }),
    );
  }

  const contactLine = [contact.email, contact.phone].filter(Boolean).join(" | ");
  const linksLine = contact.links.join(" | ");
  if (contactLine) {
    paragraphs.push(plain(contactLine));
  }
  if (linksLine) {
    paragraphs.push(plain(linksLine));
  }

  paragraphs.push(heading("SUMMARY"));
  paragraphs.push(plain(tailored.summary));

  paragraphs.push(heading("CORE SKILLS"));
  for (const skill of tailored.coreSkills) {
    paragraphs.push(
      new Paragraph({
        text: skill,
        bullet: { level: 0 },
      }),
    );
  }

  paragraphs.push(heading("EXPERIENCE"));
  for (const role of tailored.experience) {
    const roleHeader = buildRoleHeader(role);
    if (roleHeader) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: roleHeader, bold: true })],
          spacing: { before: 120, after: 60 },
        }),
      );
    }
    for (const bullet of role.bullets) {
      paragraphs.push(
        new Paragraph({
          text: bullet,
          bullet: { level: 0 },
        }),
      );
    }
  }

  paragraphs.push(heading("PROJECTS"));
  for (const project of tailored.projects) {
    if (project.name) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: project.name, bold: true })],
          spacing: { before: 120, after: 60 },
        }),
      );
    }
    for (const bullet of project.bullets) {
      paragraphs.push(
        new Paragraph({
          text: bullet,
          bullet: { level: 0 },
        }),
      );
    }
  }

  paragraphs.push(heading("EDUCATION"));
  for (const item of tailored.education) {
    const line = [item.degree, item.field, item.school].filter(Boolean).join(" | ");
    const dates = [item.start, item.end].filter(Boolean).join(" - ");
    if (line) {
      paragraphs.push(plain(line));
    }
    if (dates) {
      paragraphs.push(plain(dates));
    }
  }

  const doc = new Document({
    sections: [{ properties: {}, children: paragraphs }],
  });

  return Packer.toBuffer(doc);
}
