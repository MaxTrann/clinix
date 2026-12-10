// Dịch vụ khám theo chuyên khoa: dịch vụ khai chuyên khoa thì chỉ bác sĩ cùng chuyên khoa được nhận (API kiểm lại, lỗi DICH_VU_KHAC_CHUYEN_KHOA).
// `chuyenKhoaId` rỗng nghĩa là chưa chọn chuyên khoa: khi đó chưa loại dịch vụ nào.
export function serviceFitsSpecialty(
  service: { chuyenKhoaId?: string | null },
  chuyenKhoaId: string,
): boolean {
  return (
    !service.chuyenKhoaId ||
    chuyenKhoaId === '' ||
    service.chuyenKhoaId === chuyenKhoaId
  );
}
