import 'reflect-metadata';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DoctorProfileModule } from '../../admin/doctors/doctor-profile.module.js';
import { DoctorRepository } from '../../admin/doctors/doctor.repository.js';
import { DoctorModule } from '../doctor.module.js';
import {
  listSourceFiles,
  readSource,
  stripComments,
  walkModuleTree,
} from '../testing/architecture-scan.js';

// BSP-16, BSP-17: cạnh mới doctor → admin (đọc hồ sơ bác sĩ) đi một chiều và chỉ qua đúng một dịch vụ đọc.
const DOCTOR_DIR = fileURLToPath(new URL('..', import.meta.url));

describe('BSP — ranh giới module doctor → admin', () => {
  it('BSP-16: DoctorModule import DoctorProfileModule; module đó chỉ xuất DoctorRepository, không import ngược, không chu trình', async () => {
    expect(Reflect.getMetadata('imports', DoctorModule)).toContain(
      DoctorProfileModule,
    );
    expect(Reflect.getMetadata('exports', DoctorProfileModule)).toEqual([
      DoctorRepository,
    ]);
    const fromDoctor = await walkModuleTree(DoctorModule);
    expect(fromDoctor.cycle).toBeNull();
    const fromAdmin = await walkModuleTree(DoctorProfileModule);
    expect(fromAdmin.cycle).toBeNull();
    expect(
      [...fromAdmin.references.keys()].map((module) => module.name),
    ).not.toContain('DoctorModule');
  });

  it('BSP-17: mã doctor/ chỉ lấy từ admin/ (ngoài entities) đúng module hồ sơ và dịch vụ đọc', () => {
    const found = listSourceFiles(DOCTOR_DIR)
      .flatMap((file) =>
        [
          ...stripComments(readSource(file)).matchAll(
            /from\s+'(?:\.\.\/)+(admin\/[^']+)'/g,
          ),
        ]
          .map((match) => match[1] as string)
          .filter((target) => !target.startsWith('admin/entities/'))
          .map(
            (target) =>
              `${relative(DOCTOR_DIR, file).split(sep).join('/')}: ${target}`,
          ),
      )
      .sort();

    expect(found).toEqual([
      'doctor.module.ts: admin/doctors/doctor-profile.module.js',
      'self-profile/doctor-self-profile.service.ts: admin/doctors/doctor.repository.js',
    ]);
  });
});
