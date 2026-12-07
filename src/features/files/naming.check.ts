import { isCompliantName, isExternalDoc, NAME_MAX, suggestFileName } from './naming'

/** R-150: kiểm nhanh quy tắc đặt tên (chạy khi dev, như validateFixtures). Trả về danh sách lỗi. */
export function checkNaming(): { failures: string[]; cases: number } {
  const failures: string[] = []
  const eq = (input: string, expected: string, opts?: Parameters<typeof suggestFileName>[1]) => {
    const got = suggestFileName(input, opts)
    if (got !== expected) failures.push(`${input} → ${got} (cần ${expected})`)
  }
  const ok = (input: string) => {
    const got = suggestFileName(input)
    if (got.length > NAME_MAX || !isCompliantName(got)) failures.push(`${input} → ${got} (không đạt quy tắc)`)
  }
  ok('261116_THIHUB_Chia_se_dat_ten_file_va_quan_ly_phien_ban_v01.docx')
  eq('261116_THIHUB_Chia_se_dat_ten_file_va_quan_ly_phien_ban_v01.docx', '261116_Chia_se_dat_ten_v01.docx')
  eq('Báo cáo khảo sát FINAL (1).docx', '261120_Bao_cao_khao_sat_v01.docx')
  eq('Slide giới thiệu v2.pptx', '261120_Gioi_thieu_v02.pptx')
  eq('Kế hoạch HTQT của ĐMST.XLSX', '261120_Ke_hoach_HTQT_v01.xlsx')
  eq('261120_Bao_cao_khao_sat_v01.docx', '261120_Bao_cao_khao_sat_v01.docx')
  eq('991340_Ten_lech.pdf', '261120_991340_ten_lech_v01.pdf')
  eq('Báo cáo khảo sát.docx', '261120_Bao_cao_khao_sat_v04.docx', { series: { shortName: 'Bao_cao_khao_sat', nextVersion: 4 } })
  eq('image.png', '261120_Image_v01.png')
  for (const x of ['266-KH/TU.pdf', 'NQ57_khoa_hoc.pdf', '1234_QD_UBND.docx']) if (!isExternalDoc(x)) failures.push(`${x} phải là văn bản ngoài`)
  for (const x of ['261111_KH_uom_tao_v01.docx', 'KH 2026.docx', 'Báo cáo.docx']) if (isExternalDoc(x)) failures.push(`${x} không phải văn bản ngoài`)
  ok('Phuongphapnghiencuukhoahoccongnghe ungdungtrongdoanhnghiep.docx')
  return { failures, cases: 16 }
}
