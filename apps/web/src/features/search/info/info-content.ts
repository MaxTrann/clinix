import { TERMS_WALLET_HASH } from '../../../shared/routes/info-paths';

// Chữ của bốn trang thông tin, chép NGUYÊN VĂN từ bản nội dung Đại duyệt ngày 07/12/2026 (đã đối chiếu luật nghiệp vụ với mã API).
// Đổi luật nghiệp vụ (đặt, huỷ, đổi lịch, vắng mặt, ví, dữ liệu gửi AI) thì sửa chữ ở đây theo. Cố ý không ghi các con số Admin cấu hình được.

export interface InfoSection {
  // Mã neo `#<id>` của mục: trang mở ở đầu và TÔ NỔI BẬT mục này, không cuộn tới (chỉ mục "Ví CLINIX" cần; góp ý của Trung, 18/12/2026)
  id?: string;
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface InfoQuestion {
  question: string;
  answer: string;
}

export interface InfoPageContent {
  title: string;
  sections?: InfoSection[];
  // Hỏi đáp: mỗi câu đóng sẵn, bấm để mở
  questions?: InfoQuestion[];
}

// Bản dài viết cho người đi khám, Đại duyệt ngày 08/12/2026
export const ABOUT_CONTENT: InfoPageContent = {
  title: 'Về chúng tôi',
  sections: [
    {
      paragraphs: [
        'CLINIX là phòng khám đa khoa với nhiều chi nhánh. Đi khám thường mất thời gian vì phải đến sớm và chờ đợi mà chưa biết mình sẽ gặp bác sĩ nào. Chúng tôi xây dựng CLINIX để bạn đặt lịch khám trực tuyến, biết trước mình khám với ai, lúc nào và ở đâu.',
      ],
    },
    {
      heading: 'Khám tại CLINIX',
      paragraphs: [
        'Chúng tôi nhận khám theo chuyên khoa và khám tổng quát. Các chuyên khoa gồm Nội tổng quát, Nhi khoa, Tim mạch, Da liễu, Tai Mũi Họng và nhiều chuyên khoa khác, để cả gia đình bạn có thể khám ở cùng một nơi.',
        'Trước khi đặt, bạn xem được chuyên khoa, chức danh, số năm kinh nghiệm và đánh giá của từng bác sĩ. Đánh giá chỉ đến từ những người đã khám xong, nên bạn có thêm cơ sở để chọn.',
        'Giá khám và tiền đặt cọc được hiển thị rõ trước khi bạn xác nhận. Phần phí còn lại thanh toán tại quầy.',
      ],
    },
    {
      heading: 'Đặt lịch dễ dàng',
      paragraphs: [
        'Bạn chọn dịch vụ, bác sĩ và khung giờ còn trống tại chi nhánh thuận tiện nhất. Bạn có thể đặt cho mình hoặc cho người thân bằng hồ sơ đã lưu, không phải khai lại mỗi lần.',
        'Nếu bận đột xuất, bạn đổi hoặc huỷ lịch ngay trên web theo quy định. Tiền cọc được hoàn vào ví CLINIX tuỳ thời điểm bạn huỷ.',
      ],
    },
    {
      heading: 'Đồng hành cùng bạn',
      paragraphs: [
        'Trước giờ khám, chúng tôi gửi email nhắc lịch. Sau khi khám, bạn xem lại được hồ sơ khám bác sĩ đã ghi và gửi đánh giá.',
        'Khi cần hỗ trợ, bạn nhắn tin với chi nhánh. Mục Cẩm nang sức khỏe có các bài viết để bạn tìm hiểu thêm, còn Trợ lý AI giải đáp để bạn tham khảo, không thay cho chẩn đoán của bác sĩ.',
      ],
    },
    {
      paragraphs: [
        'Đây là sản phẩm của một đồ án sinh viên. Chi nhánh, bác sĩ và giá khám trên trang là dữ liệu minh hoạ, không dùng để khám chữa bệnh thật.',
      ],
    },
  ],
};

export const FAQ_CONTENT: InfoPageContent = {
  title: 'Câu hỏi thường gặp',
  questions: [
    {
      question: 'Làm sao để đặt lịch khám?',
      answer:
        'Đăng ký tài khoản và xác minh email bằng mã OTP. Sau đó chọn dịch vụ, bác sĩ, khung giờ, hồ sơ người đi khám rồi xác nhận.',
    },
    {
      question: 'Tôi đặt lịch cho người thân được không?',
      answer:
        'Được. Thêm hồ sơ người thân trong tài khoản, rồi chọn người đi khám khi đặt lịch.',
    },
    {
      question: 'Đặt cọc và thanh toán thế nào?',
      answer:
        'Dịch vụ có đặt cọc: bạn trả cọc bằng ví CLINIX. Khung giờ được giữ trong thời gian hiển thị khi đặt, quá hạn chưa thanh toán thì lịch tự huỷ. Dịch vụ không đặt cọc thì lịch được xác nhận ngay. Phần phí còn lại thanh toán tại quầy.',
    },
    {
      question: 'Huỷ lịch có được hoàn cọc không?',
      answer:
        'Bạn huỷ được lịch đang chờ thanh toán hoặc đã xác nhận. Tỷ lệ hoàn theo mốc thời gian của dịch vụ tại lúc đặt: huỷ càng sát giờ hẹn hoàn càng ít, quá giờ hẹn thì không hoàn. Các mốc hiển thị ở bước xác nhận đặt lịch. Tiền hoàn vào ví CLINIX. Lịch bị huỷ do bác sĩ nghỉ hoặc do Quản trị viên thì được hoàn toàn bộ cọc.',
    },
    {
      question: 'Tôi đổi lịch được không?',
      answer:
        'Lịch đã xác nhận có thể tự đổi sang khung giờ khác của cùng bác sĩ, cùng dịch vụ, cùng chi nhánh, trước giờ hẹn, trong số lần cho phép. Hết lượt thì gửi yêu cầu kèm lý do để Lễ tân hoặc Quản trị viên xem xét.',
    },
    {
      question: 'Nếu tôi không đến khám?',
      answer:
        'Lịch được ghi là vắng mặt và cọc không được hoàn. Vắng mặt đủ số lần quy định thì tài khoản bị tạm khoá đặt lịch trực tuyến, Quản trị viên có thể mở lại.',
    },
  ],
};

export const PRIVACY_CONTENT: InfoPageContent = {
  title: 'Chính sách bảo mật',
  sections: [
    {
      heading: '1. Dữ liệu được lưu',
      bullets: [
        'Tài khoản: họ tên, email, số điện thoại, mật khẩu (đã băm), ngày sinh, giới tính, địa chỉ, ảnh đại diện.',
        'Hồ sơ người thân do bạn khai.',
        'Lịch hẹn, lý do khám và hồ sơ khám do bác sĩ ghi.',
        'Tin nhắn và tệp đính kèm.',
        'Giao dịch ví và đánh giá bác sĩ.',
      ],
    },
    {
      heading: '2. Ai xem được',
      bullets: [
        'Hồ sơ khám: chỉ bạn và bác sĩ phụ trách lịch khám đó.',
        'Tin nhắn: người trong cuộc trò chuyện. Hộp thư lễ tân do Lễ tân của chi nhánh đó xem. Quản trị viên không vào được phần nhắn tin.',
        'Đánh giá bác sĩ hiển thị công khai với tên rút gọn, ví dụ "Nguyễn A.".',
      ],
    },
    {
      heading: '3. Dịch vụ bên ngoài',
      bullets: [
        'Cloudinary: lưu ảnh.',
        'Gmail: gửi mã OTP và email thông báo.',
        'VNPay (môi trường thử nghiệm): nạp ví.',
        'Groq và Google: Trợ lý AI. Email, số điện thoại, ngày tháng năm, dãy số dài và mã lịch được che trước khi gửi, nhưng không che được mọi thông tin. Đừng nhập họ tên, số điện thoại, CCCD hay hồ sơ bệnh.',
      ],
    },
    {
      heading: '4. Bảo vệ dữ liệu',
      bullets: [
        'Mật khẩu được băm bằng Argon2id, không lưu dạng đọc được.',
        'Kết nối dùng HTTPS.',
        'Cookie đăng nhập không đọc được bằng mã chạy trên trình duyệt.',
        'Ngoài cookie đăng nhập, trình duyệt chỉ nhớ chi nhánh bạn đã chọn.',
      ],
    },
    {
      heading: '5. Quyền của bạn',
      paragraphs: [
        'Bạn sửa thông tin của mình trong "Hồ sơ người khám". Hệ thống chưa có chức năng tự xoá tài khoản.',
      ],
    },
  ],
};

export const TERMS_CONTENT: InfoPageContent = {
  title: 'Điều khoản sử dụng',
  sections: [
    {
      heading: '1. Tài khoản',
      paragraphs: [
        'Khai đúng thông tin và tự giữ mật khẩu. Tài khoản dùng sai mục đích có thể bị khoá.',
      ],
    },
    {
      heading: '2. Đặt lịch',
      paragraphs: [
        'Mỗi hồ sơ chỉ giữ được số lịch hẹn nhất định cùng lúc. Hãy đến đúng giờ để Lễ tân tiếp đón. Quy định đặt cọc, huỷ, đổi lịch và vắng mặt nêu ở trang Câu hỏi thường gặp.',
      ],
    },
    {
      id: TERMS_WALLET_HASH,
      heading: '3. Ví CLINIX',
      bullets: [
        'Nạp ví qua VNPay ở môi trường thử nghiệm, không dùng tiền thật.',
        'Số dư dùng để trả cọc. Tiền hoàn cọc được cộng vào ví.',
        'Rút tiền: bạn gửi yêu cầu, Quản trị viên duyệt thì số tiền được trừ khỏi ví. Hệ thống không tự chuyển khoản ngân hàng.',
      ],
    },
    {
      heading: '4. Trợ lý AI',
      paragraphs: [
        'Câu trả lời chỉ để tham khảo, không thay cho chẩn đoán của bác sĩ. Trợ lý dành cho người từ 18 tuổi. Khi khẩn cấp hãy gọi 115 hoặc đến cơ sở y tế gần nhất.',
      ],
    },
    {
      heading: '5. Đánh giá',
      paragraphs: ['Quản trị viên có thể ẩn đánh giá không phù hợp.'],
    },
  ],
};
