import { personName, unitById } from '../../mock/directory'
import type { Doc } from '../../mock/types'
import { normalize } from '../../shared/format'

/**
 * R-149: nội dung mẫu cho tài liệu demo (không có tệp thật). Sinh tất định theo mã tài liệu + tên + chú thích,
 * mỗi lần mở ra cùng một nội dung. Nội dung chung chung, không có email/số điện thoại; tên người chỉ lấy từ danh sách nhân sự.
 */

export type Block =
  | { t: 'header'; unit: string; place: string }
  | { t: 'title'; text: string; sub?: string }
  | { t: 'h'; text: string }
  | { t: 'p'; text: string }
  | { t: 'table'; caption: string; head: string[]; rows: string[][] }
  | { t: 'sign'; role: string; name: string }

export interface PagedContent {
  pages: Block[][]
}

export interface Slide {
  kind: 'title' | 'bullets' | 'chart' | 'table' | 'end'
  title: string
  sub?: string
  bullets?: string[]
  chart?: { label: string; value: number }[]
  table?: { head: string[]; rows: string[][] }
}

export type Cell = string | number
export interface Sheet {
  name: string
  rows: Cell[][]
}

// ---------- PRNG ----------
function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

function rng(seedText: string) {
  let a = hash(seedText)
  const next = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1))
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)]
  const shuffle = <T,>(xs: readonly T[]): T[] => {
    const out = [...xs]
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1))
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }
  return { next, int, pick, shuffle }
}
type Rng = ReturnType<typeof rng>

const nf = new Intl.NumberFormat('vi-VN')
export const fmtNum = (n: number) => nf.format(n)

// ---------- Chủ đề ----------
type Topic = 'form' | 'survey' | 'market' | 'invite' | 'script' | 'press' | 'minutes' | 'budget' | 'checklist' | 'guests' | 'projects' | 'medical' | 'quote' | 'chart' | 'generic'

export function topicOf(doc: Pick<Doc, 'name' | 'caption'>): Topic {
  const s = normalize(`${doc.name} ${doc.caption}`).replace(/[_.-]+/g, ' ')
  if (/phieu khao sat|mau phieu/.test(s)) return 'form'
  if (/khao sat/.test(s)) return 'survey'
  if (/thi truong/.test(s)) return 'market'
  if (/thu moi/.test(s)) return 'invite'
  if (/kich ban/.test(s)) return 'script'
  if (/thong cao/.test(s)) return 'press'
  if (/bien ban|hoi truong/.test(s)) return 'minutes'
  if (/du toan|kinh phi/.test(s)) return 'budget'
  if (/checklist|kiem thu/.test(s)) return 'checklist'
  if (/khach moi/.test(s)) return 'guests'
  if (/ho so du an|du an/.test(s)) return 'projects'
  if (/giay kham|kham benh/.test(s)) return 'medical'
  if (/bao gia/.test(s)) return 'quote'
  if (/bieu do/.test(s)) return 'chart'
  return 'generic'
}

const SECTORS = ['Nông nghiệp công nghệ cao', 'Chế biến thực phẩm', 'Du lịch và dịch vụ', 'Công nghệ thông tin', 'Giáo dục và đào tạo', 'Thương mại điện tử']
const PLACES = ['TP. Thanh Hóa', 'Sầm Sơn', 'Nghi Sơn', 'Hoằng Hóa', 'Quảng Xương', 'Thọ Xuân', 'Đông Sơn', 'Triệu Sơn', 'Bỉm Sơn', 'Hậu Lộc']
const NEEDS = ['Kết nối nhà đầu tư', 'Tư vấn pháp lý', 'Đào tạo kỹ năng số', 'Tiếp cận vốn vay', 'Mặt bằng sản xuất', 'Quảng bá sản phẩm']
const COMPANY_A = ['Công nghệ', 'Nông sản', 'Giải pháp số', 'Thực phẩm sạch', 'Du lịch xanh', 'Thiết bị thông minh', 'Thương mại', 'Giáo dục']
const COMPANY_B = ['An Phát', 'Hưng Thịnh', 'Minh Tâm', 'Sông Mã', 'Hàm Rồng', 'Lam Kinh', 'Phú Xuân', 'Bình Minh', 'Đông Á', 'Tân Tiến', 'Việt Hưng', 'Sao Mai']
const STAFF = ['P-01', 'P-04', 'P-05', 'P-06', 'P-07', 'P-08']

const fill = (r: Rng, s: string) =>
  s
    .replace(/\{n\}/g, () => String(r.int(80, 160)))
    .replace(/\{m\}/g, () => String(r.int(12, 45)))
    .replace(/\{p\}/g, () => String(r.int(18, 86)))
    .replace(/\{s\}/g, () => `${r.int(2, 3)},${r.int(1, 9)}`)
    .replace(/\{d\}/g, () => `${r.int(21, 30)}/11/2026`)
    .replace(/\{d1\}/g, () => `0${r.int(1, 4)}/11/2026`)
    .replace(/\{d2\}/g, () => `${r.int(10, 15)}/11/2026`)
    .replace(/\{sector\}/g, () => r.pick(SECTORS).toLowerCase())

const GENERIC_SENTENCES = [
  'Trung tâm đã phối hợp với các phòng chuyên môn rà soát số liệu, đối chiếu với kế hoạch năm và thống nhất các nội dung trọng tâm.',
  'Các đơn vị liên quan cập nhật tiến độ định kỳ hằng tuần để kịp thời tổng hợp, báo cáo Ban Tổng Giám đốc.',
  'Kết quả bước đầu cho thấy nhu cầu hỗ trợ về chuyển đổi số, kết nối đầu tư và đào tạo kỹ năng quản trị vẫn ở mức cao.',
  'Nội dung này cần được đối chiếu với số liệu chính thức trước khi sử dụng trong văn bản gửi cơ quan quản lý.',
  'Đề nghị các phòng chuyên môn góp ý trực tiếp trong mục Trao đổi của công việc để nhóm thực hiện tổng hợp một lần.',
  'Một số chỉ tiêu chưa đạt do thời gian triển khai ngắn và nguồn lực của nhóm thực hiện còn hạn chế.',
  'Nhóm thực hiện tiếp tục hoàn thiện phương pháp thu thập số liệu, bảo đảm tính nhất quán giữa các đợt.',
  'Việc chia sẻ dữ liệu giữa các đơn vị được thực hiện qua kho tài liệu chung, có phân quyền theo vai trò.',
  'Trên cơ sở đó, Trung tâm đề xuất ưu tiên nguồn lực cho các hoạt động có tác động trực tiếp tới cộng đồng khởi nghiệp.',
  'Tiến độ chung đạt khoảng {p}% so với kế hoạch; các hạng mục còn lại dự kiến hoàn thành trước ngày {d}.',
  'Tổng số {n} doanh nghiệp, tổ chức đã tham gia, trong đó {m} đơn vị lần đầu tiếp cận chương trình.',
  'Các số liệu trong tài liệu là số liệu tạm tính, sẽ được cập nhật sau khi có báo cáo của các đơn vị.',
]

interface TopicSpec {
  title: string
  headings: string[]
  sentences: string[]
  table?: (r: Rng) => { caption: string; head: string[]; rows: string[][] }
}

const sectorTable = (r: Rng) => {
  const rows = r.shuffle(SECTORS).slice(0, 5).map((s) => [s, String(r.int(8, 34))])
  const total = rows.reduce((a, x) => a + Number(x[1]), 0)
  return {
    caption: 'Bảng 1. Cơ cấu phiếu theo lĩnh vực',
    head: ['Lĩnh vực', 'Số phiếu', 'Tỷ lệ (%)'],
    rows: [...rows.map((x) => [x[0], x[1], ((Number(x[1]) / total) * 100).toFixed(1).replace('.', ',')]), ['Tổng cộng', String(total), '100,0']],
  }
}

const SPECS: Record<Topic, TopicSpec> = {
  form: {
    title: 'PHIẾU KHẢO SÁT DOANH NGHIỆP KHỞI NGHIỆP SÁNG TẠO',
    headings: ['Phần A. Thông tin chung', 'Phần B. Hoạt động sản xuất, kinh doanh', 'Phần C. Mức độ ứng dụng công nghệ số', 'Phần D. Nhu cầu hỗ trợ'],
    sentences: [
      'Thông tin trong phiếu chỉ dùng cho mục đích thống kê, tổng hợp; Trung tâm không công bố thông tin riêng của từng doanh nghiệp.',
      'Doanh nghiệp vui lòng đánh dấu vào ô phù hợp hoặc ghi câu trả lời vào chỗ trống.',
      'Với câu hỏi có nhiều lựa chọn, doanh nghiệp có thể chọn tối đa ba phương án ưu tiên nhất.',
      'Mức độ ứng dụng công nghệ số được tự đánh giá theo thang điểm từ 1 (chưa ứng dụng) đến 5 (ứng dụng toàn diện).',
    ],
    table: () => ({
      caption: 'Thông tin doanh nghiệp',
      head: ['Câu hỏi', 'Trả lời'],
      rows: [['Tên doanh nghiệp', '……………………………'], ['Năm thành lập', '……………'], ['Lĩnh vực hoạt động chính', '……………………………'], ['Số lao động hiện có', '……………'], ['Địa bàn hoạt động', '……………………………']],
    }),
  },
  survey: {
    title: 'BÁO CÁO KẾT QUẢ KHẢO SÁT DOANH NGHIỆP KHỞI NGHIỆP SÁNG TẠO',
    headings: ['Mục đích và phạm vi khảo sát', 'Phương pháp và đối tượng khảo sát', 'Kết quả chính', 'Nhu cầu hỗ trợ của doanh nghiệp', 'Đánh giá chung', 'Kiến nghị'],
    sentences: [
      'Khảo sát được thực hiện từ ngày {d1} đến ngày {d2}, bằng phiếu trực tuyến kết hợp phỏng vấn trực tiếp.',
      'Đối tượng khảo sát là doanh nghiệp khởi nghiệp sáng tạo, hộ kinh doanh và nhóm dự án đang hoạt động trên địa bàn tỉnh.',
      'Tổng số phiếu hợp lệ thu về là {n} phiếu, tỷ lệ phản hồi đạt {p}%.',
      'Nhóm lĩnh vực có tỷ lệ tham gia cao nhất là {sector}, chiếm {p}% số phiếu.',
      'Phần lớn doanh nghiệp có quy mô dưới 10 lao động và thời gian hoạt động dưới 3 năm.',
      'Nhu cầu được hỗ trợ nhiều nhất là kết nối nhà đầu tư, tiếp theo là tư vấn pháp lý và đào tạo kỹ năng bán hàng trực tuyến.',
      'Mức độ ứng dụng công nghệ số được doanh nghiệp tự đánh giá trung bình {s}/5 điểm.',
    ],
    table: sectorTable,
  },
  market: {
    title: 'BÁO CÁO TỔNG QUAN THỊ TRƯỜNG KHỞI NGHIỆP SÁNG TẠO NĂM 2025',
    headings: ['Bối cảnh chung', 'Quy mô và xu hướng thị trường', 'Nguồn vốn đầu tư', 'Cơ hội và thách thức', 'Khuyến nghị'],
    sentences: [
      'Năm 2025, hoạt động đầu tư cho khởi nghiệp sáng tạo có dấu hiệu phục hồi sau giai đoạn thận trọng của các quỹ.',
      'Các thương vụ giai đoạn hạt giống chiếm tỷ trọng lớn, tập trung vào {sector} và chuyển đổi số doanh nghiệp nhỏ.',
      'Nhà đầu tư ưu tiên mô hình có doanh thu ổn định, khả năng mở rộng ra thị trường khu vực.',
      'Khó khăn lớn nhất của doanh nghiệp vẫn là tiếp cận vốn và thiếu đội ngũ quản trị có kinh nghiệm.',
      'Tài liệu tổng hợp từ nhiều nguồn công khai, chỉ dùng để tham khảo trong nội bộ.',
    ],
    table: (r) => ({
      caption: 'Bảng 1. Số thương vụ theo lĩnh vực (tham khảo)',
      head: ['Lĩnh vực', 'Số thương vụ', 'Giá trị (tỷ đồng)'],
      rows: r.shuffle(SECTORS).slice(0, 5).map((s) => [s, String(r.int(4, 40)), fmtNum(r.int(20, 900))]),
    }),
  },
  invite: {
    title: 'THƯ MỜI',
    headings: ['Thời gian và địa điểm', 'Nội dung chương trình', 'Xác nhận tham dự'],
    sentences: [
      'Trung tâm trân trọng kính mời Quý đơn vị tham dự Hội thảo kết nối hệ sinh thái khởi nghiệp sáng tạo tỉnh Thanh Hóa.',
      'Thời gian: 08 giờ 00, ngày {d}; địa điểm: Hội trường tầng 3, Trung tâm.',
      'Chương trình gồm phần chia sẻ của chuyên gia, phiên trình bày dự án và thảo luận mở.',
      'Quý đơn vị vui lòng xác nhận tham dự qua đầu mối của Trung tâm trước ngày diễn ra hội thảo ba ngày.',
    ],
    table: () => ({
      caption: 'Chương trình dự kiến',
      head: ['Thời gian', 'Nội dung'],
      rows: [['08:00 – 08:30', 'Đón tiếp đại biểu'], ['08:30 – 09:00', 'Khai mạc, giới thiệu chương trình'], ['09:00 – 10:30', 'Chia sẻ của chuyên gia'], ['10:30 – 11:30', 'Trình bày dự án và thảo luận']],
    }),
  },
  script: {
    title: 'KỊCH BẢN CHƯƠNG TRÌNH HỘI THẢO',
    headings: ['Thông tin chung', 'Chương trình chi tiết', 'Phân công thực hiện', 'Công tác hậu cần'],
    sentences: [
      'Hội thảo dự kiến có khoảng {n} đại biểu, gồm đại diện cơ quan quản lý, doanh nghiệp và các trường đại học.',
      'Người dẫn chương trình bám sát thời lượng từng phần, nhắc diễn giả khi còn năm phút.',
      'Bộ phận kỹ thuật kiểm tra âm thanh, máy chiếu và đường truyền trực tuyến trước giờ khai mạc ba mươi phút.',
      'Tài liệu hội thảo được in sẵn và đặt tại bàn đón tiếp.',
    ],
    table: (r) => ({
      caption: 'Bảng phân công',
      head: ['Thời gian', 'Nội dung', 'Người phụ trách'],
      rows: [['07:30', 'Kiểm tra hội trường', personName(r.pick(STAFF))], ['08:00', 'Đón tiếp đại biểu', personName(r.pick(STAFF))], ['08:30', 'Khai mạc', personName('P-01')], ['09:00', 'Phiên chia sẻ', personName(r.pick(STAFF))], ['11:00', 'Tổng kết', personName('P-01')]],
    }),
  },
  press: {
    title: 'THÔNG CÁO BÁO CHÍ',
    headings: ['Thông tin chính', 'Hoạt động nổi bật', 'Thông tin liên hệ'],
    sentences: [
      'Ngày {d}, Trung tâm tổ chức chương trình kết nối hệ sinh thái khởi nghiệp sáng tạo với sự tham gia của {n} đại biểu.',
      'Chương trình giới thiệu {m} dự án tiêu biểu thuộc các lĩnh vực {sector}, chế biến và dịch vụ số.',
      'Đây là hoạt động thường niên nhằm thúc đẩy hợp tác giữa doanh nghiệp, nhà đầu tư và cơ sở đào tạo.',
      'Thông tin chi tiết được đăng trên trang thông tin điện tử của Trung tâm.',
    ],
  },
  minutes: {
    title: 'BIÊN BẢN XÁC NHẬN ĐẶT HỘI TRƯỜNG VÀ THIẾT BỊ',
    headings: ['Thành phần', 'Nội dung xác nhận', 'Điều khoản chung'],
    sentences: [
      'Hai bên thống nhất thời gian sử dụng hội trường từ 07 giờ 30 đến 17 giờ 00 ngày {d}.',
      'Bên cho thuê bảo đảm thiết bị hoạt động bình thường và cử nhân viên kỹ thuật trực trong suốt thời gian sử dụng.',
      'Biên bản được lập thành hai bản có giá trị như nhau, mỗi bên giữ một bản.',
    ],
    table: (r) => ({
      caption: 'Danh mục thiết bị',
      head: ['STT', 'Thiết bị', 'Số lượng', 'Tình trạng'],
      rows: [['1', 'Máy chiếu và màn chiếu', String(r.int(1, 2)), 'Tốt'], ['2', 'Micro không dây', String(r.int(4, 8)), 'Tốt'], ['3', 'Loa hội trường', '2', 'Tốt'], ['4', 'Bàn ghế đại biểu', String(r.int(80, 150)), 'Tốt']],
    }),
  },
  budget: {
    title: 'DỰ TOÁN KINH PHÍ CHƯƠNG TRÌNH',
    headings: ['Căn cứ lập dự toán', 'Nội dung chi', 'Nguồn kinh phí'],
    sentences: ['Dự toán được lập trên cơ sở định mức chi hiện hành và báo giá tham khảo.', 'Các khoản chi được quyết toán theo thực tế, không vượt tổng dự toán được duyệt.'],
  },
  checklist: {
    title: 'DANH MỤC KIỂM THỬ',
    headings: ['Phạm vi kiểm thử', 'Kết quả', 'Tồn tại'],
    sentences: ['Danh mục áp dụng cho bản phát hành thử nghiệm.', 'Các lỗi mức nghiêm trọng phải được xử lý trước khi phát hành.'],
  },
  guests: { title: 'DANH SÁCH KHÁCH MỜI', headings: ['Thành phần mời'], sentences: ['Danh sách mời dự kiến, cập nhật theo xác nhận của các đơn vị.'] },
  projects: { title: 'HỒ SƠ DỰ ÁN', headings: ['Tổng hợp hồ sơ'], sentences: ['Bảng tổng hợp hồ sơ tạm tính, chưa qua thẩm định.'] },
  medical: {
    title: 'GIẤY KHÁM BỆNH',
    headings: ['Thông tin', 'Ghi chú'],
    sentences: ['Nội dung chuyên môn của giấy khám bệnh được ẩn trong bản demo.', 'Tệp chỉ dùng làm minh chứng kèm đơn nghỉ ốm.'],
  },
  quote: {
    title: 'BẢNG BÁO GIÁ',
    headings: ['Thông tin báo giá', 'Điều kiện'],
    sentences: ['Báo giá có hiệu lực trong 30 ngày kể từ ngày phát hành.', 'Giá đã bao gồm thuế giá trị gia tăng và chi phí vận chuyển nội tỉnh.'],
    table: (r) => ({
      caption: 'Chi tiết báo giá',
      head: ['Hạng mục', 'Số lượng', 'Đơn giá (đồng)'],
      rows: [['Màn hình 27 inch', String(r.int(2, 6)), fmtNum(r.int(40, 70) * 100000)], ['Giá treo màn hình', String(r.int(2, 6)), fmtNum(r.int(4, 9) * 100000)], ['Cáp kết nối', String(r.int(2, 6)), fmtNum(r.int(1, 3) * 100000)]],
    }),
  },
  chart: {
    title: 'MẪU BIỂU ĐỒ SỐ LIỆU',
    headings: ['Nguyên tắc trình bày', 'Các loại biểu đồ', 'Lưu ý'],
    sentences: ['Mỗi biểu đồ chỉ thể hiện một thông điệp chính.', 'Chú giải viết đầy đủ, không lặp lại tiêu đề.', 'Số liệu trong biểu đồ phải có nguồn.'],
  },
  generic: {
    title: '',
    headings: ['Căn cứ', 'Nội dung chính', 'Tổ chức thực hiện', 'Đề xuất'],
    sentences: [],
  },
}

const titleOf = (doc: Doc, topic: Topic) => SPECS[topic].title || (doc.caption || doc.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ')).toUpperCase()

/** Ước lượng chiều cao (px) để ngắt trang, khổ A4 794×1123, lề ~76px. */
function blockHeight(b: Block): number {
  switch (b.t) {
    case 'header':
      return 140
    case 'title':
      return b.sub ? 96 : 70
    case 'h':
      return 44
    case 'p':
      return Math.ceil(b.text.length / 92) * 22 + 12
    case 'table':
      return 44 + (b.rows.length + 1) * 30
    case 'sign':
      return 150
  }
}

const PAGE_CAP = 950

function paginate(blocks: Block[]): Block[][] {
  const pages: Block[][] = [[]]
  let used = 0
  for (const b of blocks) {
    const h = blockHeight(b)
    if (used + h > PAGE_CAP && pages[pages.length - 1].length > 0) {
      pages.push([])
      used = 0
    }
    pages[pages.length - 1].push(b)
    used += h
  }
  return pages
}

function dateLine(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `Thanh Hóa, ngày ${d} tháng ${m} năm ${y}`
}

export function synthPaged(doc: Doc): PagedContent {
  const r = rng(`${doc.id}|${doc.name}|${doc.caption}`)
  const topic = topicOf(doc)
  const spec = SPECS[topic]
  const unit = unitById.get(doc.unitId)?.name ?? ''
  const target = Math.max(2, Math.min(doc.kind === 'PDF' ? 7 : 5, Math.round(doc.sizeKb / 160) + 2))
  const blocks: Block[] = [{ t: 'header', unit, place: dateLine(doc.uploadedAt) }, { t: 'title', text: titleOf(doc, topic), sub: doc.caption }]
  const pool = r.shuffle([...spec.sentences, ...r.shuffle(GENERIC_SENTENCES)])
  let si = 0
  const sentence = () => fill(r, pool[si++ % pool.length])
  const headings = [...spec.headings, ...SPECS.generic.headings.filter((h) => !spec.headings.includes(h))]
  let est = 0
  let hi = 0
  let tableDone = false
  while (est < (target - 1) * PAGE_CAP + 300 && hi < 12) {
    const head = headings[hi % headings.length]
    blocks.push({ t: 'h', text: `${hi + 1}. ${head}` })
    const paras = r.int(2, 3)
    for (let i = 0; i < paras; i++) blocks.push({ t: 'p', text: Array.from({ length: r.int(2, 3) }, sentence).join(' ') })
    if (!tableDone && spec.table && hi >= 1) {
      blocks.push({ t: 'table', ...spec.table(r) })
      tableDone = true
    }
    hi++
    est = blocks.reduce((a, b) => a + blockHeight(b), 0)
  }
  blocks.push({ t: 'sign', role: topic === 'minutes' ? 'ĐẠI DIỆN BÊN THUÊ' : 'NGƯỜI LẬP', name: personName(doc.uploaderId) })
  return { pages: paginate(blocks) }
}

export function synthSlides(doc: Doc): Slide[] {
  const r = rng(`${doc.id}|slides|${doc.name}`)
  const topic = topicOf(doc)
  const spec = SPECS[topic]
  const headings = spec.headings.length ? spec.headings : SPECS.generic.headings
  const pool = r.shuffle([...spec.sentences, ...GENERIC_SENTENCES])
  const count = Math.max(5, Math.min(10, Math.round(doc.sizeKb / 200) + 4))
  const title = doc.caption || titleOf(doc, topic)
  const slides: Slide[] = [{ kind: 'title', title, sub: `${unitById.get(doc.unitId)?.name ?? ''} · ${personName(doc.uploaderId)}` }, { kind: 'bullets', title: 'Nội dung', bullets: headings.slice(0, 5) }]
  let i = 0
  while (slides.length < count - 1) {
    const k = slides.length % 3
    if (k === 0) slides.push({ kind: 'chart', title: 'Số liệu theo lĩnh vực', chart: r.shuffle(SECTORS).slice(0, 5).map((s) => ({ label: s, value: r.int(10, 60) })) })
    else if (k === 1) slides.push({ kind: 'bullets', title: headings[i++ % headings.length], bullets: Array.from({ length: 3 }, (_, j) => fill(r, pool[(i * 3 + j) % pool.length])) })
    else slides.push({ kind: 'table', title: 'Tổng hợp nhanh', table: { head: ['Chỉ tiêu', 'Kế hoạch', 'Thực hiện'], rows: ['Doanh nghiệp tham gia', 'Hội thảo, tọa đàm', 'Dự án được tư vấn'].map((c) => { const p = r.int(10, 80); return [c, String(p), String(Math.round(p * (0.6 + r.next() * 0.5)))] }) } })
  }
  slides.push({ kind: 'end', title: 'Trân trọng cảm ơn!', sub: 'Mọi góp ý xin gửi trong mục Trao đổi của công việc.' })
  return slides
}

const company = (r: Rng) => `Công ty TNHH ${r.pick(COMPANY_A)} ${r.pick(COMPANY_B)}`

export function synthSheets(doc: Doc): Sheet[] {
  const r = rng(`${doc.id}|sheet|${doc.name}`)
  const topic = topicOf(doc)
  if (topic === 'survey' || topic === 'form') {
    const n = Number(/(\d+)\s*phiếu/.exec(doc.caption)?.[1] ?? 60)
    const rows: Cell[][] = [['STT', 'Mã phiếu', 'Tên doanh nghiệp', 'Lĩnh vực', 'Địa bàn', 'Năm thành lập', 'Số lao động', 'Doanh thu 2025 (triệu đồng)', 'Mức độ ứng dụng số (1–5)', 'Nhu cầu hỗ trợ']]
    for (let i = 1; i <= n; i++) rows.push([i, `PKS-${String(i).padStart(3, '0')}`, company(r), r.pick(SECTORS), r.pick(PLACES), String(r.int(2016, 2025)), r.int(2, 48), r.int(3, 180) * 10, r.int(1, 5), r.pick(NEEDS)])
    const bySector = SECTORS.map((s) => {
      const xs = rows.slice(1).filter((x) => x[3] === s)
      const avg = xs.length ? xs.reduce((a, x) => a + Number(x[8]), 0) / xs.length : 0
      return [s, xs.length, Math.round(xs.reduce((a, x) => a + Number(x[6]), 0) / Math.max(1, xs.length)), avg.toFixed(1).replace('.', ',')] as Cell[]
    })
    return [
      { name: 'Phieu_tho', rows },
      { name: 'Tong_hop', rows: [['Lĩnh vực', 'Số phiếu', 'Lao động bình quân', 'Điểm ứng dụng số bình quân'], ...bySector, ['Tổng cộng', n, '', '']] },
      { name: 'Ghi_chu', rows: [['Trường', 'Mô tả'], ['Mã phiếu', 'Mã do nhóm khảo sát cấp, không trùng'], ['Doanh thu 2025', 'Doanh nghiệp tự khai, đơn vị triệu đồng'], ['Mức độ ứng dụng số', '1 = chưa ứng dụng … 5 = ứng dụng toàn diện'], ['Nhu cầu hỗ trợ', 'Lựa chọn ưu tiên nhất']] },
    ]
  }
  if (topic === 'checklist') {
    const features = ['Đăng nhập', 'Giao việc', 'Danh sách việc', 'Lịch', 'Gantt', 'Nhắn tin', 'Tải tệp', 'Thông báo', 'Đơn từ', 'Tổng quan']
    const rows: Cell[][] = [['STT', 'Mã ca kiểm thử', 'Chức năng', 'Bước kiểm thử', 'Kết quả mong đợi', 'Trạng thái', 'Người kiểm', 'Ghi chú']]
    for (let i = 1; i <= 36; i++) {
      const f = r.pick(features)
      rows.push([i, `TC-${String(i).padStart(3, '0')}`, f, `Thực hiện thao tác chính của ${f.toLowerCase()}`, 'Hiển thị đúng, không lỗi', r.pick(['Đạt', 'Đạt', 'Đạt', 'Lỗi', 'Chưa chạy']), personName(r.pick(['P-04', 'P-06', 'P-05'])), ''])
    }
    const bugs: Cell[][] = [['Mã lỗi', 'Ca kiểm thử', 'Mô tả', 'Mức độ', 'Trạng thái']]
    rows.slice(1).filter((x) => x[5] === 'Lỗi').forEach((x, i) => bugs.push([`L-${String(i + 1).padStart(2, '0')}`, x[1], `Lỗi hiển thị ở ${String(x[2]).toLowerCase()}`, r.pick(['Thấp', 'Trung bình', 'Cao']), r.pick(['Mới', 'Đang sửa', 'Đã sửa'])]))
    return [{ name: 'Kiem_thu', rows }, { name: 'Loi', rows: bugs }]
  }
  if (topic === 'budget') {
    const items = ['Thuê hội trường', 'In ấn tài liệu', 'Nước uống, giải khát', 'Thù lao chuyên gia', 'Truyền thông', 'Văn phòng phẩm', 'Thuê thiết bị', 'Chi khác']
    const rows: Cell[][] = [['STT', 'Nội dung chi', 'Đơn vị tính', 'Số lượng', 'Đơn giá (đồng)', 'Thành tiền (đồng)', 'Ghi chú']]
    let total = 0
    items.forEach((it, i) => {
      const q = r.int(1, 120)
      const p = r.int(2, 60) * 50000
      total += q * p
      rows.push([i + 1, it, r.pick(['Gói', 'Bộ', 'Người', 'Ngày', 'Suất']), q, p, q * p, ''])
    })
    rows.push(['', 'Tổng cộng', '', '', '', total, ''])
    return [{ name: 'Du_toan', rows }, { name: 'Can_cu', rows: [['Căn cứ'], ['Định mức chi hiện hành của Trung tâm'], ['Báo giá tham khảo của nhà cung cấp']] }]
  }
  if (topic === 'guests') {
    const orgs = ['Sở Khoa học và Công nghệ', 'Sở Kế hoạch và Đầu tư', 'Hiệp hội Doanh nghiệp tỉnh', 'Trường Đại học Hồng Đức', 'Quỹ đầu tư khởi nghiệp', 'Báo, đài địa phương', 'Doanh nghiệp khởi nghiệp']
    const rows: Cell[][] = [['STT', 'Đơn vị mời', 'Thành phần', 'Số lượng', 'Xác nhận', 'Đầu mối của Trung tâm']]
    orgs.forEach((o, i) => rows.push([i + 1, o, r.pick(['Lãnh đạo đơn vị', 'Đại diện phòng chuyên môn', 'Đại diện']), r.int(1, 6), r.pick(['Đã xác nhận', 'Chờ xác nhận']), personName(r.pick(STAFF))]))
    return [{ name: 'Khach_moi', rows }, { name: 'Tong_hop', rows: [['Trạng thái', 'Số đơn vị'], ['Đã xác nhận', rows.slice(1).filter((x) => x[4] === 'Đã xác nhận').length], ['Chờ xác nhận', rows.slice(1).filter((x) => x[4] !== 'Đã xác nhận').length]] }]
  }
  // Hồ sơ dự án và mặc định
  const rows: Cell[][] = [['STT', 'Mã hồ sơ', 'Tên dự án', 'Đơn vị đề xuất', 'Lĩnh vực', 'Kinh phí đề xuất (triệu đồng)', 'Trạng thái']]
  for (let i = 1; i <= 28; i++) rows.push([i, `HS-${String(i).padStart(3, '0')}`, `Dự án ${r.pick(['ứng dụng', 'phát triển', 'thương mại hóa', 'thử nghiệm'])} ${r.pick(SECTORS).toLowerCase()}`, company(r), r.pick(SECTORS), r.int(5, 120) * 10, r.pick(['Đủ hồ sơ', 'Thiếu hồ sơ', 'Đang rà soát'])])
  return [{ name: 'Ho_so', rows }, { name: 'Tong_hop', rows: [['Trạng thái', 'Số hồ sơ'], ...['Đủ hồ sơ', 'Thiếu hồ sơ', 'Đang rà soát'].map((s) => [s, rows.slice(1).filter((x) => x[6] === s).length] as Cell[])] }]
}
