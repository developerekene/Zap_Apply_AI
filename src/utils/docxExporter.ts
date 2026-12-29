import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  BorderStyle,
  TabStopPosition,
  TabStopType
} from 'docx';
import { ResumeData, CvTemplateId } from '../types';

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

interface TemplateDocxTheme {
  font: string;
  accentHex: string;
  nameSize: number; // half-points (e.g. 32 = 16pt)
  headingSize: number;
  bodySize: number;
  headerAlign: (typeof AlignmentType)[keyof typeof AlignmentType];
  sectionAfter: number;
  bulletAfter: number;
}

function getTemplateTheme(templateId: CvTemplateId): TemplateDocxTheme {
  switch (templateId) {
    case 'modern':
      return {
        font: 'Calibri',
        accentHex: '2563EB',
        nameSize: 34,
        headingSize: 21,
        bodySize: 20,
        headerAlign: AlignmentType.LEFT,
        sectionAfter: 100,
        bulletAfter: 50
      };
    case 'compact':
      return {
        font: 'Arial',
        accentHex: '0F172A',
        nameSize: 28,
        headingSize: 19,
        bodySize: 18,
        headerAlign: AlignmentType.CENTER,
        sectionAfter: 60,
        bulletAfter: 30
      };
    case 'uk_public':
      return {
        font: 'Georgia',
        accentHex: '1E3A5F',
        nameSize: 30,
        headingSize: 21,
        bodySize: 20,
        headerAlign: AlignmentType.LEFT,
        sectionAfter: 110,
        bulletAfter: 55
      };
    case 'executive':
    default:
      return {
        font: 'Arial',
        accentHex: '0F172A',
        nameSize: 32,
        headingSize: 20,
        bodySize: 19,
        headerAlign: AlignmentType.CENTER,
        sectionAfter: 90,
        bulletAfter: 45
      };
  }
}

/**
 * Generates and downloads a true ATS-safe Microsoft Word (.docx) CV document matching
 * the chosen layout template.
 */
export async function exportResumeToDocx(
  resumeData: ResumeData,
  templateId: CvTemplateId,
  companyName?: string
): Promise<void> {
  const theme = getTemplateTheme(templateId);
  const children: Paragraph[] = [];

  const sectionHeading = (title: string) =>
    new Paragraph({
      spacing: { before: 180, after: theme.sectionAfter },
      border: {
        bottom: {
          color: theme.accentHex,
          space: 3,
          style: BorderStyle.SINGLE,
          size: 8
        }
      },
      children: [
        new TextRun({
          text: title,
          bold: true,
          font: theme.font,
          size: theme.headingSize,
          color: theme.accentHex
        })
      ]
    });

  // 1. Contact Header
  const fullName = (resumeData.contact?.fullName || 'Candidate Name').toUpperCase();
  children.push(
    new Paragraph({
      alignment: theme.headerAlign,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: fullName,
          bold: true,
          font: theme.font,
          size: theme.nameSize,
          color: '0F172A'
        })
      ]
    })
  );

  const contactLine1 = [
    resumeData.contact?.location,
    resumeData.contact?.phone,
    resumeData.contact?.email
  ].filter(Boolean);

  if (contactLine1.length > 0) {
    children.push(
      new Paragraph({
        alignment: theme.headerAlign,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: contactLine1.join('  •  '),
            font: theme.font,
            size: theme.bodySize - 1,
            color: '334155'
          })
        ]
      })
    );
  }

  const contactLine2 = [
    resumeData.contact?.linkedin ? `LinkedIn: ${resumeData.contact.linkedin}` : null,
    resumeData.contact?.portfolio ? `Portfolio: ${resumeData.contact.portfolio}` : null,
    resumeData.contact?.github ? `GitHub: ${resumeData.contact.github}` : null
  ].filter(Boolean);

  if (contactLine2.length > 0) {
    children.push(
      new Paragraph({
        alignment: theme.headerAlign,
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: contactLine2.join('  •  '),
            font: theme.font,
            size: theme.bodySize - 2,
            color: '475569'
          })
        ]
      })
    );
  }

  // 2. Professional Summary
  if (resumeData.summary) {
    children.push(
      sectionHeading(templateId === 'uk_public' ? 'PERSONAL PROFILE & EXECUTIVE SUMMARY' : 'PROFESSIONAL SUMMARY')
    );
    children.push(
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({
            text: resumeData.summary,
            font: theme.font,
            size: theme.bodySize,
            color: '1E293B'
          })
        ]
      })
    );
  }

  // 3. Skills
  const skills = resumeData.skills;
  if (
    skills &&
    (skills.technical?.length ||
      skills.toolsAndFrameworks?.length ||
      skills.soft?.length ||
      skills.certifications?.length)
  ) {
    children.push(
      sectionHeading(templateId === 'uk_public' ? 'KEY COMPETENCIES & SKILLS' : 'CORE COMPETENCIES & SKILLS')
    );

    const pushSkillRow = (label: string, list?: string[]) => {
      if (!list || list.length === 0) return;
      children.push(
        new Paragraph({
          spacing: { after: 50 },
          children: [
            new TextRun({
              text: `${label}: `,
              bold: true,
              font: theme.font,
              size: theme.bodySize,
              color: '0F172A'
            }),
            new TextRun({
              text: list.join(', '),
              font: theme.font,
              size: theme.bodySize,
              color: '334155'
            })
          ]
        })
      );
    };

    pushSkillRow('Technical Skills', skills.technical);
    pushSkillRow('Tools & Frameworks', skills.toolsAndFrameworks);
    pushSkillRow('Domain & Leadership', skills.soft);
    pushSkillRow('Certifications', skills.certifications);
  }

  // 4. Professional Experience
  if (resumeData.experience && resumeData.experience.length > 0) {
    children.push(
      sectionHeading(templateId === 'uk_public' ? 'EMPLOYMENT HISTORY' : 'PROFESSIONAL EXPERIENCE')
    );

    for (const exp of resumeData.experience) {
      const dates = `${exp.startDate || ''} – ${exp.endDate || (exp.current ? 'Present' : '')}`;
      children.push(
        new Paragraph({
          spacing: { before: 100, after: 35 },
          tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
          children: [
            new TextRun({
              text: exp.role || 'Role',
              bold: true,
              font: theme.font,
              size: theme.bodySize + 1,
              color: '0F172A'
            }),
            new TextRun({
              text: ` — ${exp.company || ''}`,
              font: theme.font,
              size: theme.bodySize + 1,
              color: '334155'
            }),
            new TextRun({
              text: `\t${dates}`,
              bold: true,
              font: theme.font,
              size: theme.bodySize - 1,
              color: '475569'
            })
          ]
        })
      );

      if (exp.location) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: exp.location,
                italics: true,
                font: theme.font,
                size: theme.bodySize - 2,
                color: '64748B'
              })
            ]
          })
        );
      }

      for (const bullet of exp.achievements || []) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: theme.bulletAfter },
            children: [
              new TextRun({
                text: bullet,
                font: theme.font,
                size: theme.bodySize,
                color: '1E293B'
              })
            ]
          })
        );
      }
    }
  }

  // 5. Projects
  if (resumeData.projects && resumeData.projects.length > 0) {
    children.push(sectionHeading('SELECTED PROJECTS'));
    for (const proj of resumeData.projects) {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 30 },
          children: [
            new TextRun({
              text: proj.name,
              bold: true,
              font: theme.font,
              size: theme.bodySize + 1,
              color: '0F172A'
            }),
            ...(proj.technologies?.length
              ? [
                  new TextRun({
                    text: ` [${proj.technologies.join(', ')}]`,
                    font: theme.font,
                    size: theme.bodySize - 1,
                    color: '475569'
                  })
                ]
              : [])
          ]
        })
      );
      if (proj.description) {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: proj.description,
                font: theme.font,
                size: theme.bodySize,
                color: '334155'
              })
            ]
          })
        );
      }
    }
  }

  // 6. Education
  if (resumeData.education && resumeData.education.length > 0) {
    children.push(sectionHeading('EDUCATION & QUALIFICATIONS'));
    for (const edu of resumeData.education) {
      const eduDates = `${edu.startDate || ''} – ${edu.endDate || ''}`;
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 40 },
          tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
          children: [
            new TextRun({
              text: `${edu.degree}${edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}`,
              bold: true,
              font: theme.font,
              size: theme.bodySize,
              color: '0F172A'
            }),
            new TextRun({
              text: `, ${edu.institution}${edu.gpa ? ` (GPA: ${edu.gpa})` : ''}`,
              font: theme.font,
              size: theme.bodySize,
              color: '334155'
            }),
            new TextRun({
              text: `\t${eduDates}`,
              bold: true,
              font: theme.font,
              size: theme.bodySize - 1,
              color: '475569'
            })
          ]
        })
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: templateId === 'compact' ? 720 : 900,
              right: templateId === 'compact' ? 720 : 900,
              bottom: templateId === 'compact' ? 720 : 900,
              left: templateId === 'compact' ? 720 : 900
            }
          }
        },
        children
      }
    ]
  });

  const blob = await Packer.toBlob(doc);
  const safeName = (resumeData.contact?.fullName || 'Candidate').replace(/\s+/g, '_');
  const safeCompany = companyName ? companyName.replace(/\s+/g, '_') : 'Tailored';
  triggerBlobDownload(blob, `${safeName}_CV_${templateId}_${safeCompany}.docx`);
}

/**
 * Generates and downloads a formatted Word (.docx) document for Cover Letters,
 * STAR Personal Statements, or Interview Prep Kits.
 */
export async function exportTextDocumentToDocx(params: {
  title: string;
  subtitle?: string;
  bodyText: string;
  fileName: string;
}): Promise<void> {
  const { title, subtitle, bodyText, fileName } = params;
  const paragraphs: Paragraph[] = [
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: title,
          bold: true,
          font: 'Calibri',
          size: 30,
          color: '0F172A'
        })
      ]
    })
  ];

  if (subtitle) {
    paragraphs.push(
      new Paragraph({
        spacing: { after: 180 },
        border: {
          bottom: { color: 'CBD5E1', space: 4, style: BorderStyle.SINGLE, size: 6 }
        },
        children: [
          new TextRun({
            text: subtitle,
            font: 'Calibri',
            size: 20,
            color: '475569'
          })
        ]
      })
    );
  }

  const lines = bodyText.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      paragraphs.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
      continue;
    }

    const isHeading =
      /^(Essential Criterion|Criterion|SUPPORTING PERSONAL STATEMENT|TECHNICAL QUESTIONS|BEHAVIORAL STAR|QUESTIONS TO ASK|Situation:|Task:|Action:|Result:)/i.test(
        line
      );

    if (line.startsWith('• ') || line.startsWith('- ')) {
      paragraphs.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: line.replace(/^[•\-]\s*/, ''),
              font: 'Calibri',
              size: 21,
              color: '1E293B'
            })
          ]
        })
      );
    } else {
      paragraphs.push(
        new Paragraph({
          spacing: { before: isHeading ? 120 : 0, after: 80 },
          children: [
            new TextRun({
              text: line,
              bold: isHeading,
              font: 'Calibri',
              size: isHeading ? 22 : 21,
              color: isHeading ? '0F172A' : '1E293B'
            })
          ]
        })
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: { margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 } }
        },
        children: paragraphs
      }
    ]
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, fileName.endsWith('.docx') ? fileName : `${fileName}.docx`);
}
