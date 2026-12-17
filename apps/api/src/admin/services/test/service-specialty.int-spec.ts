import 'reflect-metadata';
import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { AuditRepository } from '../../../audit/audit.repository.js';
import { AuditService } from '../../../audit/audit.service.js';
import {
  createTestDataSource,
  readTestDbSettings,
  resetTables,
} from '../../../database/testing/test-database.js';
import { ExamPriceReader } from '../../../pricing/exam-price.reader.js';
import { BranchAccessPolicy } from '../../../rbac/branch-access.policy.js';
import { UpdateDoctorProfileDto } from '../../doctors/doctor.dto.js';
import { DoctorRepository } from '../../doctors/doctor.repository.js';
import { DoctorUpdateRepository } from '../../doctors/doctor-update.repository.js';
import { DoctorUpdateService } from '../../doctors/doctor-update.service.js';
import { AdminAccountNotifier } from '../../notifications/admin-account-notifier.js';
import { StaffAccountRepository } from '../../staff-accounts/staff-account.repository.js';
import { AdminFixtures } from '../../testing/admin-fixtures.js';
import { ServiceRepository } from '../service.repository.js';
import { ServiceService } from '../service.service.js';

// Dịch vụ khám theo chuyên khoa trên MySQL 8.4 THẬT (quy tắc service 73): câu SQL đọc/ghi chuyên khoa, ba đường chặn và khóa chống đua.
const system = { kind: 'ToanHeThong' } as const;

describe('DVCK dịch vụ khám theo chuyên khoa — MySQL thật', () => {
  let db: DataSource;
  let services: ServiceService;
  let serviceRepo: ServiceRepository;
  let writer: DoctorUpdateRepository;
  let doctors: DoctorUpdateService;
  let fx: AdminFixtures;

  beforeAll(async () => {
    db = await createTestDataSource(readTestDbSettings());
    serviceRepo = new ServiceRepository(db);
    services = new ServiceService(serviceRepo, new BranchAccessPolicy());
  });
  beforeEach(async () => {
    await resetTables(db);
    fx = new AdminFixtures(db);
    writer = new DoctorUpdateRepository(db);
    doctors = new DoctorUpdateService(
      writer,
      new DoctorRepository(db, new ExamPriceReader(db)),
      new BranchAccessPolicy(),
      new AuditService(new AuditRepository()),
      new AdminAccountNotifier(),
    );
  });
  afterEach(() => vi.restoreAllMocks());
  afterAll(async () => db?.destroy());

  /** Một bác sĩ (chuyên khoa A, dịch vụ A) và một cặp chuyên khoa B, dịch vụ B cũng bật ở chi nhánh của bác sĩ. */
  async function world() {
    const branch = await fx.branch();
    const doctor = (await fx.doctor(branch)).profile;
    const other = await fx.catalog();
    await db.query(
      'INSERT INTO chi_nhanh_dich_vu_kham (chi_nhanh_id, dich_vu_kham_id) VALUES (?, ?)',
      [branch.chiNhanhId, other.service.dichVuKhamId],
    );
    const form = (over: Partial<UpdateDoctorProfileDto>) =>
      Object.assign(new UpdateDoctorProfileDto(), {
        chuyenKhoaId: doctor.chuyenKhoaId,
        chiNhanhId: doctor.chiNhanhId,
        dichVuKhamId: doctor.dichVuKhamId,
        chucDanh: doctor.chucDanh,
        hocVi: doctor.hocVi,
        soNamKinhNghiem: doctor.soNamKinhNghiem,
        ...over,
      });
    return {
      doctor,
      form,
      specialtyA: doctor.chuyenKhoaId,
      serviceA: doctor.dichVuKhamId,
      specialtyB: other.specialty.chuyenKhoaId,
      serviceB: other.service.dichVuKhamId,
    };
  }

  const storedDoctor = async (id: string) => {
    const rows: { khoa: string; dichVu: string }[] = await db.query(
      'SELECT CAST(chuyen_khoa_id AS CHAR) AS khoa, CAST(dich_vu_kham_id AS CHAR) AS dichVu FROM bac_si WHERE tai_khoan_id = ?',
      [id],
    );
    return rows[0];
  };
  const mismatched = async () => {
    const rows: { n: string }[] = await db.query(
      'SELECT COUNT(*) AS n FROM bac_si b INNER JOIN dich_vu_kham d ON d.dich_vu_kham_id = b.dich_vu_kham_id WHERE d.chuyen_khoa_id IS NOT NULL AND d.chuyen_khoa_id <> b.chuyen_khoa_id',
    );
    return Number(rows[0]!.n);
  };

  it('DVCK-19: đặt đúng khoa của bác sĩ thì ghi và đọc lại có tên; khoa khác thì 409 và không đổi; bỏ về mọi khoa được', async () => {
    const w = await world();

    const saved = await services.update(system, w.serviceA, {
      chuyenKhoaId: w.specialtyA,
    });
    expect(saved).toMatchObject({
      chuyenKhoaId: w.specialtyA,
      tenChuyenKhoa: expect.any(String),
    });
    await expect(
      services.update(system, w.serviceA, { chuyenKhoaId: w.specialtyB }),
    ).rejects.toMatchObject({
      status: 409,
      maLoi: 'CHUYEN_KHOA_DICH_VU_DANG_DUNG',
    });
    expect((await serviceRepo.getById(w.serviceA))?.chuyenKhoaId).toBe(
      w.specialtyA,
    );
    await expect(
      services.update(system, w.serviceA, { chuyenKhoaId: null }),
    ).resolves.toMatchObject({ chuyenKhoaId: null, tenChuyenKhoa: null });
  });

  it('DVCK-20: sửa hồ sơ: dịch vụ khoa khác ⇒ 400, không đổi bac_si; đổi cả chuyên khoa lẫn dịch vụ ⇒ được', async () => {
    const w = await world();
    await services.update(system, w.serviceB, { chuyenKhoaId: w.specialtyB });

    await expect(
      doctors.update(
        system,
        '1',
        w.doctor.taiKhoanId,
        w.form({ dichVuKhamId: w.serviceB }),
      ),
    ).rejects.toMatchObject({ maLoi: 'DICH_VU_KHAC_CHUYEN_KHOA' });
    expect(await storedDoctor(w.doctor.taiKhoanId)).toEqual({
      khoa: w.specialtyA,
      dichVu: w.serviceA,
    });

    await doctors.update(
      system,
      '1',
      w.doctor.taiKhoanId,
      w.form({ dichVuKhamId: w.serviceB, chuyenKhoaId: w.specialtyB }),
    );
    expect(await storedDoctor(w.doctor.taiKhoanId)).toEqual({
      khoa: w.specialtyB,
      dichVu: w.serviceB,
    });
  });

  it('DVCK-20b: chỉ đổi chuyên khoa mà giữ dịch vụ đã gắn khoa khác ⇒ 400, không đổi bac_si', async () => {
    const w = await world();
    await services.update(system, w.serviceA, { chuyenKhoaId: w.specialtyA });

    await expect(
      doctors.update(
        system,
        '1',
        w.doctor.taiKhoanId,
        w.form({ chuyenKhoaId: w.specialtyB }),
      ),
    ).rejects.toMatchObject({ maLoi: 'DICH_VU_KHAC_CHUYEN_KHOA' });
    expect(await storedDoctor(w.doctor.taiKhoanId)).toEqual({
      khoa: w.specialtyA,
      dichVu: w.serviceA,
    });
  });

  it('DVCK-21: tạo nhân sự đọc đúng chuyên khoa mà dịch vụ đòi hỏi, NULL khi mọi chuyên khoa', async () => {
    const w = await world();
    const staff = new StaffAccountRepository();
    await services.update(system, w.serviceB, { chuyenKhoaId: w.specialtyB });

    expect(await staff.lockServiceSpecialty(db.manager, w.serviceB)).toBe(
      w.specialtyB,
    );
    expect(await staff.lockServiceSpecialty(db.manager, w.serviceA)).toBeNull();
  });

  it('DVCK-22: đặt chuyên khoa giữa lúc đang chuyển bác sĩ khoa khác vào dịch vụ thì phải chờ rồi bị 409, không bao giờ lệch khoa', async () => {
    const w = await world();
    let reached!: () => void;
    let release!: () => void;
    const paused = new Promise<void>((resolve) => (reached = resolve));
    const gate = new Promise<void>((resolve) => (release = resolve));
    const original = writer.update.bind(writer);
    vi.spyOn(writer, 'update').mockImplementation(async (...args) => {
      reached();
      await gate;
      return original(...args);
    });

    // Giao dịch sửa hồ sơ đã kiểm chuyên khoa của dịch vụ B nhưng CHƯA ghi bac_si
    const move = doctors.update(
      system,
      '1',
      w.doctor.taiKhoanId,
      w.form({ dichVuKhamId: w.serviceB }),
    );
    await paused;
    let settled = false;
    const assign = services
      .update(system, w.serviceB, { chuyenKhoaId: w.specialtyB })
      .finally(() => {
        settled = true;
      });
    const outcome = assign.then(
      () => 'ghi được',
      (error: { maLoi?: string }) => error.maLoi,
    );
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(settled).toBe(false);

    release();
    await move;
    expect(await outcome).toBe('CHUYEN_KHOA_DICH_VU_DANG_DUNG');
    expect(await mismatched()).toBe(0);
  });
});
