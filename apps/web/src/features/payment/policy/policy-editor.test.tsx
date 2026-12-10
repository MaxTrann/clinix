import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getServicePolicy, saveServicePolicy } from './api/policy-api';
import { PolicyEditor } from './policy-editor';
import { FIELD_MESSAGES } from './policy-form';
import { POLICY_TEXT } from './policy-text';

// payment F5: ô "Mức đặt cọc" tự ngăn nghìn khi gõ (Đại yêu cầu 10/12/2026), thân gửi đi vẫn là chuỗi chữ số. Dữ liệu giả.
vi.mock('./api/policy-api', () => ({
  getServicePolicy: vi.fn(),
  saveServicePolicy: vi.fn(),
}));

const service = {
  dichVuKhamId: '7',
  ten: 'Khám tim mạch',
  giaMacDinh: '300000.00',
  mucDatCoc: '100000.00',
  coChinhSachRieng: true,
};

beforeEach(() => {
  vi.mocked(getServicePolicy).mockResolvedValue({
    dichVuKhamId: '7',
    mucDatCoc: '100000.00',
    moc: [],
  });
  vi.mocked(saveServicePolicy).mockReset();
  vi.mocked(saveServicePolicy).mockImplementation((dichVuKhamId, input) =>
    Promise.resolve({
      dichVuKhamId,
      mucDatCoc: `${input.mucDatCoc}.00`,
      moc: input.moc,
    }),
  );
});

async function openEditor() {
  render(<PolicyEditor service={service} onSaved={() => undefined} />);
  return screen.findByRole('textbox', { name: POLICY_TEXT.depositLabel });
}
const type = (input: HTMLElement, value: string) =>
  fireEvent.change(input, { target: { value } });
const save = () =>
  fireEvent.click(screen.getByRole('button', { name: POLICY_TEXT.save }));

describe('PolicyEditor: ô mức đặt cọc', () => {
  it('WCP-01 cọc đã lưu hiện có dấu chấm nghìn; gõ số mới tự thêm chấm; gửi chuỗi chữ số; "Hủy" quay về bản đã lưu', async () => {
    const input = await openEditor();
    expect(input).toHaveValue('100.000');

    type(input, '50000');
    expect(input).toHaveValue('50.000');
    save();
    expect(await screen.findByRole('status')).toHaveTextContent(
      POLICY_TEXT.saved,
    );
    expect(vi.mocked(saveServicePolicy).mock.calls[0]![1].mucDatCoc).toBe(
      '50000',
    );
    expect(input).toHaveValue('50.000');

    type(input, '120000');
    fireEvent.click(screen.getByRole('button', { name: POLICY_TEXT.cancel }));
    expect(input).toHaveValue('50.000');
  });

  it('WCP-06 cọc vượt giá hay để trống ⇒ báo dưới ô, không gửi', async () => {
    const input = await openEditor();

    type(input, '300001');
    save();
    expect(input).toHaveValue('300.001');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(FIELD_MESSAGES.MUC_COC_VUOT_GIA);

    type(input, '');
    save();
    expect(input).toHaveAccessibleDescription(
      FIELD_MESSAGES.MUC_COC_KHONG_HOP_LE,
    );
    expect(saveServicePolicy).not.toHaveBeenCalled();
  });
});
