import 'reflect-metadata';
import { Controller, Delete, Get, Post, type Type } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants.js';
import { Reflector } from '@nestjs/core';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  findRouteRoleViolations,
  type SourceFile,
} from '../appointments/testing/architecture-rules.js';
import { ROLES_KEY, Roles } from '../auth/decorators/roles.decorator.js';
import { ADMIN_SCOPE_KEY } from '../rbac/admin-scope.js';
import { RequireAdminScope } from '../rbac/decorators/require-admin-scope.decorator.js';
import { auditAdminControllers } from '../rbac/testing/admin-route-audit.js';
import { DoctorModule } from './doctor.module.js';
import { ExaminationModule } from './examination/examination.module.js';
import { AdminLeaveController } from './leave-approval/admin-leave.controller.js';
import { DoctorLeaveController } from './leave-requests/doctor-leave.controller.js';
import { AdminScheduleController } from './schedule-view/admin-schedule.controller.js';
import { DoctorScheduleController } from './schedule-view/doctor-schedule.controller.js';
import { ReceptionScheduleController } from './schedule-view/reception-schedule.controller.js';
import { DoctorSelfProfileController } from './self-profile/doctor-self-profile.controller.js';
import { ShiftAssignmentController } from './shifts/shift-assignment.controller.js';
import {
  listSourceFiles,
  readSource,
  stripComments,
} from './testing/architecture-scan.js';

// Doctor QH-01, HD-09 (PLAN 7.7, 7.10): quét route của CẢ module doctor, không chỉ doctor/examination/ (phần đó đã có QHK-09).
// Lý do: e2e chỉ kiểm từng route đã biết; route MỚI quên @Roles thì RolesGuard cho mọi vai trò đã đăng nhập đi qua, quên
// @RequireAdminScope thì Admin Chi nhánh không bị giới hạn phạm vi — không test nào đỏ. Bộ quét ở đây tự đọc danh sách controller
// từ metadata của module (không viết tay), nên route thêm sau này tự bị quét.
// Tái dùng hai bộ quét có sẵn: `findRouteRoleViolations` (AR-02 của booking) và `auditAdminControllers` (C1 PQ-11 của rbac).
const SRC_DIR = fileURLToPath(new URL('..', import.meta.url));
const DOCTOR_DIR = fileURLToPath(new URL('.', import.meta.url));

/** Controller đã đăng ký: DoctorModule và module con ExaminationModule (DoctorModule import nó). */
const controllersOf = (module: Type<unknown>) =>
  (Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, module) ??
    []) as Type<unknown>[];
const registered = () => [
  ...controllersOf(DoctorModule),
  ...controllersOf(ExaminationModule),
];

/**
 * Route có vai trò Quản trị viên mà không có @RequireAdminScope (đọc metadata cùng cách guard: method thay class).
 * `auditAdminControllers` chỉ xét route có đường dẫn bắt đầu bằng `admin/`; hàm này bắt thêm route của Quản trị viên đặt ngoài `admin/`.
 */
function findAdminRoleWithoutScope(
  controllers: Iterable<Type<unknown>>,
): string[] {
  const reflector = new Reflector();
  const failures: string[] = [];
  for (const controller of controllers) {
    const prototype = controller.prototype as Record<string, unknown>;
    for (const name of Object.getOwnPropertyNames(prototype)) {
      const handler = prototype[name];
      if (name === 'constructor' || typeof handler !== 'function') continue;
      const targets = [handler, controller];
      const roles = reflector.getAllAndOverride<unknown>(ROLES_KEY, targets);
      const scope = reflector.getAllAndOverride<unknown>(
        ADMIN_SCOPE_KEY,
        targets,
      );
      if (
        Array.isArray(roles) &&
        roles.includes('QuanTriVien') &&
        scope === undefined
      )
        failures.push(
          `${controller.name}.${name}: vai trò QuanTriVien nhưng thiếu @RequireAdminScope`,
        );
    }
  }
  return failures;
}

/** Mỗi `export class` trong file có `@Controller(` của doctor/ mà chưa đăng ký ở module nào (lớp (1) sẽ không thấy nó). */
function findUnregisteredControllers(
  files: readonly SourceFile[],
  known: readonly { name: string }[],
): string[] {
  const names = known.map((controller) => controller.name);
  return files.flatMap(({ path, source }) => {
    const code = stripComments(source);
    if (!/@Controller\s*\(/.test(code)) return [];
    return [...code.matchAll(/export\s+class\s+(\w+)/g)]
      .map((match) => match[1] ?? '')
      .filter((name) => !names.includes(name))
      .map(
        (name) =>
          `${path}: ${name} có @Controller nhưng chưa đăng ký ở DoctorModule hay ExaminationModule`,
      );
  });
}

const doctorFiles = (): SourceFile[] =>
  listSourceFiles(DOCTOR_DIR).map((full) => ({
    path: relative(SRC_DIR, full).split(sep).join('/'),
    source: readSource(full),
  }));

// Controller giả cho ca đột biến (chống đạt giả): mỗi lớp một kiểu vi phạm.
@Controller('admin/doctor-shifts')
@Roles('QuanTriVien')
class AdminWithoutScope {
  @Post() assign() {}
}
@Controller('admin/doctor-shifts')
class AdminRouteWithoutRoles {
  @Delete(':id') @RequireAdminScope('Any') remove() {}
}
@Controller('doctor/x')
class AdminRoleOutsideAdminPath {
  @Get() @Roles('QuanTriVien') list() {}
}
@Controller('admin/doctor-shifts')
@Roles('QuanTriVien')
@RequireAdminScope('Any')
class AdminScopedAtClass {
  @Get() list() {}
  @Post() assign() {}
}

describe('QH-01, HD-09 mọi route của module doctor có @Roles, không @Public', () => {
  it('controller thật lấy từ DoctorModule và ExaminationModule: có đủ bảy controller của phân công ca, xem lịch, nghỉ phép, hồ sơ (không đạt giả vì rỗng), và không route nào vi phạm', () => {
    const controllers = registered();
    expect(controllers).toEqual(
      expect.arrayContaining([
        ShiftAssignmentController,
        AdminScheduleController,
        DoctorScheduleController,
        ReceptionScheduleController,
        DoctorLeaveController,
        AdminLeaveController,
        DoctorSelfProfileController,
      ]),
    );
    expect(findRouteRoleViolations(controllers)).toEqual([]);
  });

  it('đột biến: route admin thiếu @Roles bị bắt', () => {
    expect(findRouteRoleViolations([AdminRouteWithoutRoles])).toEqual([
      'AdminRouteWithoutRoles.remove: thiếu @Roles (hoặc rỗng)',
    ]);
  });
});

describe('QH-01 route của Quản trị viên có @RequireAdminScope', () => {
  it('controller thật: mọi route admin/ có đúng QuanTriVien, phạm vi và AdminScopeGuard; không route QuanTriVien nào thiếu phạm vi', () => {
    const controllers = registered();
    expect(auditAdminControllers(controllers)).toEqual([]);
    expect(findAdminRoleWithoutScope(controllers)).toEqual([]);
  });

  it('đột biến: route admin/ có @Roles nhưng thiếu @RequireAdminScope bị bắt ở cả hai bộ quét', () => {
    expect(auditAdminControllers([AdminWithoutScope])).toEqual([
      'AdminWithoutScope.assign: thiếu hoặc sai bảo vệ Admin',
    ]);
    expect(findAdminRoleWithoutScope([AdminWithoutScope])).toEqual([
      'AdminWithoutScope.assign: vai trò QuanTriVien nhưng thiếu @RequireAdminScope',
    ]);
  });

  it('đột biến: route QuanTriVien đặt ngoài admin/ thiếu phạm vi — auditAdminControllers bỏ qua (theo thiết kế), bộ quét thêm thì bắt', () => {
    expect(auditAdminControllers([AdminRoleOutsideAdminPath])).toEqual([]);
    expect(findAdminRoleWithoutScope([AdminRoleOutsideAdminPath])).toEqual([
      'AdminRoleOutsideAdminPath.list: vai trò QuanTriVien nhưng thiếu @RequireAdminScope',
    ]);
  });

  it('không bắt nhầm: @Roles và @RequireAdminScope ở class đủ cho mọi route', () => {
    expect(auditAdminControllers([AdminScopedAtClass])).toEqual([]);
    expect(findAdminRoleWithoutScope([AdminScopedAtClass])).toEqual([]);
  });
});

describe('QH-01 mọi lớp @Controller trong doctor/ đã đăng ký (nếu không, hai bộ quét trên không thấy nó)', () => {
  const file = (path: string, source: string): SourceFile => ({
    path,
    source,
  });
  const declared = (name: string) =>
    `@Controller('doctor/x')\n@Roles('BacSi')\nexport class ${name} {}`;

  it('mã thật của doctor/: mọi lớp @Controller nằm trong controllers của DoctorModule hoặc ExaminationModule', () => {
    expect(findUnregisteredControllers(doctorFiles(), registered())).toEqual(
      [],
    );
  });

  it('đột biến: lớp @Controller chưa đăng ký bị bắt; lớp đã đăng ký, file không có @Controller và @Controller trong comment thì không', () => {
    const found = findUnregisteredControllers(
      [
        file('doctor/shifts/moi.controller.ts', declared('MoiController')),
        file('doctor/shifts/a.controller.ts', declared('A')),
        file('doctor/shifts/b.service.ts', 'export class BService {}'),
        file(
          'doctor/shifts/c.ts',
          "// @Controller('x') đã bỏ\nexport class C {}",
        ),
      ],
      [{ name: 'A' }],
    );
    expect(found).toEqual([
      'doctor/shifts/moi.controller.ts: MoiController có @Controller nhưng chưa đăng ký ở DoctorModule hay ExaminationModule',
    ]);
  });
});
