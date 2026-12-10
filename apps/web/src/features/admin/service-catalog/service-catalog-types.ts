export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ServiceGroup {
  nhomDichVuId: string;
  ten: string;
  thuTuHienThi: number;
  moTa: string | null;
}

// Một dòng của DANH SÁCH nhóm: thêm số dịch vụ khám thuộc nhóm (POST/PATCH nhóm chỉ trả `ServiceGroup`)
export interface ServiceGroupListItem extends ServiceGroup {
  soDichVu: number;
}

export interface ServiceCatalogItem {
  dichVuKhamId: string;
  nhomDichVuId: string;
  tenNhom: string;
  ten: string;
  thoiLuong: number;
  giaMacDinh: string;
  moTa: string | null;
  // `null` = mọi chuyên khoa
  chuyenKhoaId: string | null;
  tenChuyenKhoa: string | null;
}

export interface ServiceGroupInput {
  ten: string;
  thuTuHienThi: number;
  // `null` = không có mô tả (ô để trống); form luôn gửi khoá này
  moTa: string | null;
}

export interface ServiceInput {
  nhomDichVuId: string;
  ten: string;
  thoiLuong: number;
  giaMacDinh: string;
  moTa: string | null;
  chuyenKhoaId: string | null;
}

export interface CatalogListQuery {
  page: number;
  pageSize: number;
  q?: string;
}

export interface ServiceListQuery extends CatalogListQuery {
  nhomDichVuId?: string;
}
