import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_STATE_LABELS as BOOKING_STATE_LABELS,
  APPOINTMENT_STATES,
} from '../../booking/appointments/common/appointment-status';
import { relationshipLabel as bookingRelationshipLabel } from '../../booking/api/booking-labels';
import {
  appointmentStateLabel,
  KNOWN_RELATIONSHIP_CODES,
  KNOWN_STATE_CODES,
  relationshipLabel,
  UNKNOWN_RELATIONSHIP_LABEL,
  UNKNOWN_STATE_LABEL,
} from './labels';

// dashboard F4 — bản nhãn riêng của dashboard (MH13; quyết định của Trung 29/11/2026: chép kèm test khoá). TEST được import booking (luật ranh giới chỉ
// quét mã nguồn) để so TỪNG mã: booking đổi chữ hay thêm mã mà dashboard không đổi theo thì ca này đỏ.

describe('dashboard F4 — nhãn dùng chung', () => {
  it('MH13: nhãn trạng thái trùng từng chữ với `APPOINTMENT_STATE_LABELS` của booking, cùng tập mã', () => {
    expect([...KNOWN_STATE_CODES].sort()).toEqual(
      [...APPOINTMENT_STATES].sort(),
    );
    for (const code of APPOINTMENT_STATES)
      expect(appointmentStateLabel(code)).toBe(BOOKING_STATE_LABELS[code]);
    // Mã lạ (kể cả `DaDoiLich`) không lộ mã thô; khoá của nguyên mẫu không trúng
    expect(appointmentStateLabel('DaDoiLich')).toBe(UNKNOWN_STATE_LABEL);
    expect(appointmentStateLabel('constructor')).toBe(UNKNOWN_STATE_LABEL);
  });

  it('nhãn quan hệ trùng từng chữ với bản của booking; `BanThan` ⇒ không hiện; mã lạ ⇒ "Người thân"', () => {
    expect(KNOWN_RELATIONSHIP_CODES).toHaveLength(8);
    for (const code of KNOWN_RELATIONSHIP_CODES)
      expect(relationshipLabel(code)).toBe(bookingRelationshipLabel(code));
    expect(relationshipLabel('BanThan')).toBeNull();
    expect(relationshipLabel('HangXom')).toBe(UNKNOWN_RELATIONSHIP_LABEL);
    expect(relationshipLabel('toString')).toBe(UNKNOWN_RELATIONSHIP_LABEL);
  });
});
