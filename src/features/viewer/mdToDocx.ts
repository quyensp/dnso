import { AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, LevelFormat, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType, type ILevelsOptions, type ParagraphChild } from 'docx'
import type { List, PhrasingContent, RootContent, Table as MdTable } from 'mdast'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { splitFrontMatter } from './frontMatter.ts'

/** YK-068: chuyển .md sang Word thật: A4, Times New Roman 14, tiêu đề theo kiểu Heading (có mục lục), bảng, danh sách. */

const FONT = 'Times New Roman'
/** Khổ chữ: A4 trừ lề trái 3 cm, phải 2 cm (đơn vị twip). */
const TEXT_W = 11906 - 1701 - 1134
const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6]
const LINE = { style: BorderStyle.SINGLE, size: 4, color: '808080' }

interface Style {
  bold?: boolean
  italics?: boolean
  strike?: boolean
  color?: string
  underline?: object
}

export function buildDocx(src: string): Document {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(splitFrontMatter(src).body)
  const numbering: { reference: string; levels: ILevelsOptions[] }[] = []
  const links = new Map<string, string>()
  for (const n of tree.children) if (n.type === 'definition') links.set(n.identifier, n.url)

  const inline = (nodes: PhrasingContent[], st: Style = {}): ParagraphChild[] =>
    nodes.flatMap((n): ParagraphChild[] => {
      switch (n.type) {
        case 'text':
          // Xuống dòng mềm trong .md là dấu cách.
          return [new TextRun({ ...st, text: n.value.replace(/\s*\n\s*/g, ' ') })]
        case 'strong':
          return inline(n.children, { ...st, bold: true })
        case 'emphasis':
          return inline(n.children, { ...st, italics: true })
        case 'delete':
          return inline(n.children, { ...st, strike: true })
        case 'inlineCode':
          return [new TextRun({ ...st, text: n.value, font: 'Consolas', size: 24 })]
        case 'break':
          return [new TextRun({ break: 1 })]
        case 'link':
        case 'linkReference': {
          const href = n.type === 'link' ? n.url : links.get(n.identifier)
          if (!href || !/^(https?:|mailto:)/i.test(href)) return inline(n.children, st)
          return [new ExternalHyperlink({ link: href, children: inline(n.children, { ...st, color: '0563C1', underline: {} }) })]
        }
        case 'image':
        case 'imageReference':
          return [new TextRun({ ...st, italics: true, text: `[Ảnh: ${n.alt || ''}]` })]
        case 'html':
          return /^<br\s*\/?>$/i.test(n.value.trim()) ? [new TextRun({ break: 1 })] : [new TextRun({ ...st, text: n.value })]
        case 'footnoteReference':
          return [new TextRun({ ...st, text: n.identifier, superScript: true })]
        default:
          return []
      }
    })

  const list = (l: List, depth: number): (Paragraph | Table)[] => {
    const ref = `ds-${numbering.length + 1}`
    const left = 567 + depth * 425
    numbering.push({
      reference: ref,
      levels: [
        {
          level: 0,
          format: l.ordered ? LevelFormat.DECIMAL : LevelFormat.BULLET,
          text: l.ordered ? '%1.' : ['•', '–', '+'][Math.min(depth, 2)],
          start: l.start ?? 1,
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left, hanging: 425 } } },
        },
      ],
    })
    return l.children.flatMap((it) => {
      const task = typeof it.checked === 'boolean' ? [new TextRun({ text: it.checked ? '☑ ' : '☐ ', font: 'Segoe UI Symbol' })] : []
      // Ô đánh dấu thay cho dấu đầu dòng.
      const head = task.length ? { indent: { left, hanging: 425 } } : { numbering: { reference: ref, level: 0 } }
      let first = true
      const out: (Paragraph | Table)[] = []
      if (it.children[0]?.type !== 'paragraph') {
        out.push(new Paragraph({ ...head, children: task }))
        first = false
      }
      for (const c of it.children) {
        if (c.type === 'paragraph') {
          out.push(new Paragraph({ ...(first ? head : { indent: { left } }), spacing: { after: 60 }, children: [...(first ? task : []), ...inline(c.children)] }))
          first = false
        } else out.push(...block(c, depth + 1))
      }
      return out
    })
  }

  const table = (t: MdTable): (Paragraph | Table)[] => {
    const cols = Math.max(...t.children.map((r) => r.children.length))
    const len = (n: unknown): number => {
      const x = n as { value?: string; children?: unknown[] }
      return (x.value?.length ?? 0) + (x.children ?? []).reduce((a: number, c) => a + len(c), 0)
    }
    // Cột rộng theo lượng chữ, không cột nào quá hẹp.
    const weight = Array.from({ length: cols }, (_, i) => Math.min(60, Math.max(8, ...t.children.map((r) => (r.children[i] ? len(r.children[i]) : 0)))))
    const sum = weight.reduce((a, b) => a + b, 0)
    const widths = weight.map((w) => Math.round((w / sum) * TEXT_W))
    const align = (i: number) => (t.align?.[i] === 'center' ? AlignmentType.CENTER : t.align?.[i] === 'right' ? AlignmentType.RIGHT : AlignmentType.LEFT)
    return [
      new Table({
        width: { size: TEXT_W, type: WidthType.DXA },
        columnWidths: widths,
        rows: t.children.map(
          (r, ri) =>
            new TableRow({
              tableHeader: ri === 0,
              cantSplit: true,
              children: widths.map(
                (w, i) =>
                  new TableCell({
                    width: { size: w, type: WidthType.DXA },
                    margins: { top: 50, bottom: 50, left: 90, right: 90 },
                    borders: { top: LINE, bottom: LINE, left: LINE, right: LINE },
                    shading: ri === 0 ? { type: ShadingType.CLEAR, fill: 'EDEFF3', color: 'auto' } : undefined,
                    children: [new Paragraph({ alignment: align(i), spacing: { before: 0, after: 0 }, children: r.children[i] ? inline(r.children[i].children, ri === 0 ? { bold: true } : {}) : [] })],
                  }),
              ),
            }),
        ),
      }),
      new Paragraph({ spacing: { before: 0, after: 60 }, children: [] }),
    ]
  }

  const block = (n: RootContent, depth = 0): (Paragraph | Table)[] => {
    switch (n.type) {
      case 'heading':
        return [new Paragraph({ heading: HEADINGS[n.depth - 1], children: inline(n.children) })]
      case 'paragraph':
        return [new Paragraph({ children: inline(n.children) })]
      case 'list':
        return list(n, depth)
      case 'table':
        return table(n)
      case 'blockquote':
        return n.children.flatMap((c) =>
          c.type === 'paragraph'
            ? [new Paragraph({ indent: { left: 425 }, border: { left: { style: BorderStyle.SINGLE, size: 12, color: 'A0A8B8', space: 8 } }, children: inline(c.children, { italics: true }) })]
            : block(c, depth),
        )
      case 'code':
        return n.value.split('\n').map((l) => new Paragraph({ spacing: { before: 0, after: 0 }, shading: { type: ShadingType.CLEAR, fill: 'F3F4F6', color: 'auto' }, children: [new TextRun({ text: l, font: 'Consolas', size: 22 })] }))
      case 'thematicBreak':
        return [new Paragraph({ border: { bottom: LINE }, children: [] })]
      case 'footnoteDefinition':
        return n.children.flatMap((c) => (c.type === 'paragraph' ? [new Paragraph({ children: [new TextRun({ text: `${n.identifier} `, superScript: true }), ...inline(c.children)] })] : block(c, depth)))
      case 'html':
        return /^<!--[\s\S]*-->$/.test(n.value.trim()) ? [] : [new Paragraph({ children: [new TextRun(n.value)] })]
      default:
        return []
    }
  }

  const children = tree.children.flatMap((n) => block(n))
  const h = (size: number, before: number, extra: object = {}) => ({ run: { font: FONT, size, bold: true, color: '000000', ...extra }, paragraph: { spacing: { before, after: 100 }, keepNext: true } })
  return new Document({
    styles: {
      default: {
        document: { run: { font: FONT, size: 28 }, paragraph: { spacing: { before: 0, after: 120, line: 276 } } },
        heading1: h(32, 240),
        heading2: h(30, 220),
        heading3: h(28, 180),
        heading4: h(28, 160, { italics: true }),
        heading5: h(28, 140, { italics: true }),
        heading6: h(28, 140, { italics: true }),
      },
    },
    numbering: { config: numbering },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1701, right: 1134 } } }, children: children.length ? children : [new Paragraph('')] }],
  })
}

export async function mdToDocx(file: File): Promise<Blob> {
  return Packer.toBlob(buildDocx(await file.text()))
}
