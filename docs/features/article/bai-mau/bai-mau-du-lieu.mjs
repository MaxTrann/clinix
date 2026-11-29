// Dữ liệu bài mẫu cho kiểm tay và bảo vệ scope `article` (article X1; PLAN article R11). Dữ liệu GIẢ, chỉ là văn bản giáo dục sức khỏe phổ thông, không phải lời khuyên y tế.
// Chỉ là dữ liệu: `dung-bai-mau.mjs` đẩy chúng vào API quản trị. Nội dung bài là chữ thuần: dòng bắt đầu `## ` là tiêu đề phụ, dòng bắt đầu `- ` là danh sách,
// dòng trống ngăn các đoạn (PLAN article 5.5). Mọi chuỗi ở dạng NFC; tiêu đề và thẻ chỉ gồm điều mà DTO của B1 cho phép.

/** Ghép một bài từ phần mở đầu, các dấu hiệu và lời khuyên (cấu trúc có `##` và `-`). */
const compose = ({ intro, signs, advice }) =>
  [
    intro,
    '## Dấu hiệu cần chú ý',
    signs.map((sign) => `- ${sign}`).join('\n'),
    '## Lời khuyên',
    advice,
  ].join('\n\n');

const article = (tieuDe, moTaNgan, hashtag, parts) => ({
  tieuDe,
  moTaNgan,
  hashtag,
  noiDung: compose(parts),
});

/** 24 bài thường (đã xuất bản). Nhiều bài chung thẻ "sức khỏe"; thẻ "mắt" có sẵn để thử 409 `THE_TRUNG_KHONG_DAU` khi gõ "mặt". */
export const NORMAL_ARTICLES = [
  article('Huyết áp cao: những điều cần biết', 'Huyết áp cao thường không có triệu chứng rõ, nên cần đo định kỳ.', ['sức khỏe', 'tim mạch', 'người cao tuổi'], {
    intro: 'Huyết áp cao là tình trạng áp lực máu lên thành động mạch tăng kéo dài. Nhiều người chỉ phát hiện khi đi khám sức khỏe.',
    signs: ['Đau đầu vùng chẩm vào buổi sáng', 'Chóng mặt, ù tai', 'Hồi hộp, khó thở khi gắng sức'],
    advice: 'Đo huyết áp đều đặn, giảm muối trong bữa ăn, vận động vừa sức mỗi ngày và tái khám theo hẹn của bác sĩ.',
  }),
  article('Tiểu đường típ 2 và chế độ ăn hằng ngày', 'Kiểm soát đường huyết bắt đầu từ bữa ăn.', ['sức khỏe', 'tiểu đường', 'dinh dưỡng'], {
    intro: 'Tiểu đường típ 2 liên quan chặt chẽ đến cân nặng, thói quen ăn uống và mức độ vận động.',
    signs: ['Khát nước nhiều, tiểu nhiều', 'Mệt mỏi kéo dài', 'Vết thương lâu lành'],
    advice: 'Ưu tiên rau xanh, ngũ cốc nguyên hạt; hạn chế đồ ngọt và nước có đường; theo dõi đường huyết theo hướng dẫn.',
  }),
  article('Giấc ngủ ngon cho người làm văn phòng', 'Vài thói quen nhỏ giúp ngủ sâu và dậy tỉnh táo hơn.', ['sức khỏe', 'giấc ngủ', 'tinh thần'], {
    intro: 'Ngủ đủ và đúng giờ giúp cơ thể phục hồi, cải thiện trí nhớ và tâm trạng.',
    signs: ['Khó vào giấc quá 30 phút', 'Hay thức giữa đêm', 'Buồn ngủ ban ngày'],
    advice: 'Đi ngủ và thức dậy cùng giờ, tắt màn hình trước khi ngủ một giờ, hạn chế cà phê sau buổi trưa.',
  }),
  article('Chăm sóc mắt khi làm việc với màn hình', 'Quy tắc 20-20-20 và vài lưu ý để mắt đỡ mỏi.', ['sức khỏe', 'mắt', 'phòng bệnh'], {
    intro: 'Nhìn màn hình nhiều giờ làm mắt chớp ít hơn, dễ khô và mỏi.',
    signs: ['Mắt cay, khô, đỏ', 'Nhìn mờ thoáng qua', 'Đau đầu sau giờ làm'],
    advice: 'Cứ 20 phút nhìn xa 20 giây, chỉnh độ sáng phù hợp, khám mắt định kỳ mỗi năm.',
  }),
  article('Phòng ngừa cúm mùa', 'Tiêm phòng, rửa tay và giữ ấm là ba việc nên làm.', ['sức khỏe', 'phòng bệnh', 'hô hấp'], {
    intro: 'Cúm mùa lây qua giọt bắn và tiếp xúc, thường tăng khi thời tiết thay đổi.',
    signs: ['Sốt đột ngột', 'Ho, đau họng', 'Đau mỏi người'],
    advice: 'Rửa tay thường xuyên, đeo khẩu trang khi có triệu chứng, nghỉ ngơi và uống đủ nước; đi khám khi sốt cao kéo dài.',
  }),
  article('Dinh dưỡng cho trẻ biếng ăn', 'Bữa ăn vui vẻ giúp trẻ ăn ngon hơn.', ['sức khỏe', 'trẻ em', 'dinh dưỡng'], {
    intro: 'Trẻ biếng ăn là nỗi lo của nhiều gia đình, nhưng không phải lúc nào cũng do bệnh.',
    signs: ['Ngậm thức ăn lâu', 'Từ chối nhiều nhóm thực phẩm', 'Không tăng cân theo biểu đồ'],
    advice: 'Giữ giờ ăn cố định, không ép ăn, đa dạng món và tham khảo bác sĩ nếu trẻ sụt cân.',
  }),
  article('Đau dạ dày và thói quen sinh hoạt', 'Ăn đúng giờ, tránh rượu bia giúp dạ dày dễ chịu hơn.', ['sức khỏe', 'tiêu hóa'], {
    intro: 'Đau dạ dày có nhiều nguyên nhân, trong đó thói quen ăn uống và căng thẳng chiếm phần lớn.',
    signs: ['Đau âm ỉ vùng thượng vị', 'Ợ chua, buồn nôn', 'Đầy bụng sau ăn'],
    advice: 'Chia nhỏ bữa ăn, tránh đồ chua cay khi đang đau, không tự ý dùng thuốc kéo dài.',
  }),
  article('Vận động nhẹ nhàng cho người cao tuổi', 'Đi bộ, thái cực quyền và bài tập thăng bằng.', ['sức khỏe', 'người cao tuổi', 'vận động'], {
    intro: 'Vận động đều đặn giúp xương khớp dẻo dai và giảm nguy cơ té ngã.',
    signs: ['Đi lại chậm, loạng choạng', 'Đau khớp khi đứng lên', 'Hụt hơi khi leo cầu thang'],
    advice: 'Bắt đầu từ 15 phút mỗi ngày, khởi động kỹ, mang giày chắc chân và dừng khi thấy đau ngực hay chóng mặt.',
  }),
  article('Bảo vệ răng miệng cho cả gia đình', 'Đánh răng đúng cách và khám răng định kỳ.', ['sức khỏe', 'răng miệng', 'phòng bệnh'], {
    intro: 'Sâu răng và viêm nướu là bệnh răng miệng thường gặp ở mọi lứa tuổi.',
    signs: ['Ê buốt khi ăn lạnh', 'Chảy máu chân răng', 'Hơi thở có mùi kéo dài'],
    advice: 'Đánh răng hai lần mỗi ngày, dùng chỉ nha khoa, hạn chế đồ ngọt và khám răng sáu tháng một lần.',
  }),
  article('Nhận biết dấu hiệu đột quỵ sớm', 'Thời gian là yếu tố quyết định khi nghi ngờ đột quỵ.', ['sức khỏe', 'tim mạch', 'phòng bệnh'], {
    intro: 'Đột quỵ xảy ra khi mạch máu não bị tắc hoặc vỡ; cấp cứu sớm giúp giảm di chứng.',
    signs: ['Méo miệng, liệt mặt một bên', 'Yếu hoặc tê một tay, một chân', 'Nói ngọng, khó hiểu lời nói'],
    advice: 'Khi có các dấu hiệu trên, gọi cấp cứu ngay, ghi lại giờ khởi phát và không tự cho uống thuốc.',
  }),
  article('Sốt xuất huyết: khi nào cần nhập viện', 'Theo dõi sát trong những ngày sốt đầu là điều quan trọng.', ['sức khỏe', 'phòng bệnh'], {
    intro: 'Sốt xuất huyết do muỗi truyền, diễn biến có thể nặng lên vào ngày thứ ba đến thứ sáu.',
    signs: ['Sốt cao liên tục', 'Đau bụng, nôn nhiều', 'Chảy máu chân răng hoặc mũi'],
    advice: 'Uống nhiều nước, không dùng thuốc hạ sốt nhóm aspirin, đến cơ sở y tế khi có dấu hiệu cảnh báo.',
  }),
  article('Sơ cứu bỏng tại nhà', 'Làm mát vết bỏng đúng cách trong những phút đầu.', ['sức khỏe', 'phòng bệnh'], {
    intro: 'Sơ cứu đúng cách giúp giảm đau và hạn chế tổn thương sâu hơn.',
    signs: ['Da đỏ, rát', 'Phồng rộp nước', 'Vùng bỏng rộng hoặc ở mặt, bàn tay'],
    advice: 'Xả nước mát sạch khoảng 15 phút, che vết bỏng bằng gạc sạch, không bôi kem đánh răng hay mỡ; bỏng rộng cần đi khám ngay.',
  }),
  article('Ăn uống lành mạnh theo đĩa thức ăn', 'Một nửa đĩa là rau củ, một phần tư là đạm, một phần tư là tinh bột.', ['sức khỏe', 'dinh dưỡng'], {
    intro: 'Cách chia đĩa ăn đơn giản giúp cân đối dinh dưỡng mà không cần tính calo.',
    signs: ['Hay thèm đồ ngọt', 'Thiếu năng lượng giữa buổi', 'Táo bón thường xuyên'],
    advice: 'Tăng rau xanh và trái cây, chọn đạm nạc, uống đủ nước và hạn chế đồ chiên rán.',
  }),
  article('Giảm căng thẳng bằng hít thở sâu', 'Năm phút mỗi ngày đủ tạo khác biệt.', ['sức khỏe', 'tinh thần', 'giấc ngủ'], {
    intro: 'Căng thẳng kéo dài ảnh hưởng đến giấc ngủ, tiêu hóa và huyết áp.',
    signs: ['Dễ cáu gắt', 'Tim đập nhanh, thở nông', 'Khó tập trung'],
    advice: 'Hít vào bốn nhịp, giữ bốn nhịp, thở ra sáu nhịp; kết hợp đi bộ và trò chuyện với người thân.',
  }),
  article('Khám sức khỏe định kỳ nên làm những gì', 'Danh sách xét nghiệm cơ bản theo độ tuổi.', ['sức khỏe', 'phòng bệnh'], {
    intro: 'Khám định kỳ giúp phát hiện sớm bệnh lý thầm lặng như tiểu đường, mỡ máu hay huyết áp cao.',
    signs: ['Chưa khám trong hơn một năm', 'Có người thân mắc bệnh mạn tính', 'Tăng hoặc giảm cân bất thường'],
    advice: 'Mỗi năm một lần với người trên 40 tuổi; mang theo kết quả cũ và danh sách thuốc đang dùng.',
  }),
  article('Viêm xoang và cách giảm nghẹt mũi', 'Rửa mũi nước muối sinh lý và giữ ẩm không khí.', ['sức khỏe', 'hô hấp'], {
    intro: 'Viêm xoang thường kéo dài, tái đi tái lại khi thời tiết lạnh hoặc có dị ứng.',
    signs: ['Nghẹt mũi, chảy dịch đặc', 'Nặng vùng má và trán', 'Giảm khứu giác'],
    advice: 'Rửa mũi đúng cách, tránh khói bụi, không tự ý dùng thuốc nhỏ mũi kéo dài; đi khám khi sốt hoặc sưng quanh mắt.',
  }),
  article('Bệnh tay chân miệng ở trẻ nhỏ', 'Vệ sinh sạch sẽ và theo dõi dấu hiệu nặng.', ['sức khỏe', 'trẻ em', 'phòng bệnh'], {
    intro: 'Bệnh lây qua tiếp xúc và đồ chơi, thường gặp ở trẻ dưới năm tuổi.',
    signs: ['Sốt nhẹ, bỏ ăn', 'Bóng nước ở lòng bàn tay, bàn chân, miệng', 'Giật mình, run chi, ngủ gà'],
    advice: 'Cho trẻ nghỉ học, vệ sinh đồ chơi, ăn thức ăn mềm; đưa trẻ đi khám ngay khi có dấu hiệu thần kinh.',
  }),
  article('Loãng xương và canxi trong khẩu phần', 'Xương chắc khỏe là kết quả của nhiều năm chăm sóc.', ['sức khỏe', 'người cao tuổi', 'dinh dưỡng'], {
    intro: 'Loãng xương làm xương giòn, dễ gãy, nhất là ở phụ nữ sau mãn kinh.',
    signs: ['Đau lưng kéo dài', 'Thấp đi theo năm tháng', 'Gãy xương sau chấn thương nhẹ'],
    advice: 'Bổ sung canxi và vitamin D qua thực phẩm, tắm nắng sáng sớm, tập các bài chịu trọng lượng.',
  }),
  article('Dị ứng thời tiết và cách phòng tránh', 'Nhận biết tác nhân để giảm số lần lên cơn.', ['sức khỏe', 'hô hấp', 'da liễu'], {
    intro: 'Dị ứng thời tiết biểu hiện bằng hắt hơi, ngứa mũi hoặc nổi mề đay khi trời trở lạnh.',
    signs: ['Hắt hơi liên tục', 'Ngứa mắt, chảy nước mắt', 'Nổi mẩn ngứa'],
    advice: 'Giữ ấm cổ và ngực, vệ sinh chăn gối, tránh tiếp xúc bụi và phấn hoa; hỏi bác sĩ trước khi dùng thuốc kháng histamin.',
  }),
  article('Tập thể dục đều đặn: bắt đầu từ đâu', 'Chọn môn phù hợp và tăng dần cường độ.', ['sức khỏe', 'vận động'], {
    intro: 'Mỗi tuần nên có ít nhất 150 phút vận động cường độ vừa, chia nhỏ thành nhiều buổi.',
    signs: ['Ngồi nhiều hơn 8 giờ mỗi ngày', 'Thở nhanh khi leo hai tầng cầu thang', 'Đau lưng khi đứng lâu'],
    advice: 'Bắt đầu bằng đi bộ nhanh, khởi động trước và giãn cơ sau buổi tập, nghỉ khi thấy đau ngực hay choáng.',
  }),
  article('Trào ngược dạ dày: ăn gì và tránh gì', 'Điều chỉnh bữa tối và tư thế nằm.', ['sức khỏe', 'tiêu hóa'], {
    intro: 'Trào ngược xảy ra khi dịch dạ dày lên thực quản, gây nóng rát sau xương ức.',
    signs: ['Nóng rát ngực sau ăn', 'Ợ nóng về đêm', 'Ho khan kéo dài'],
    advice: 'Ăn tối sớm trước khi ngủ ba giờ, kê cao đầu giường, giảm cà phê, rượu bia và đồ béo.',
  }),
  article('Chăm sóc da mùa hanh khô', 'Giữ ẩm và chống nắng quanh năm.', ['sức khỏe', 'da liễu'], {
    intro: 'Thời tiết hanh khô làm da mất nước, dễ nứt nẻ và ngứa.',
    signs: ['Da căng, bong tróc', 'Ngứa sau khi tắm nước nóng', 'Môi nứt nẻ'],
    advice: 'Tắm nước ấm, thoa kem dưỡng ẩm ngay sau khi tắm, dùng kem chống nắng khi ra ngoài.',
  }),
  article('Uống đủ nước mỗi ngày', 'Lượng nước cần thiết thay đổi theo thời tiết và hoạt động.', ['sức khỏe', 'dinh dưỡng'], {
    intro: 'Nước tham gia vào hầu hết hoạt động của cơ thể, từ tiêu hóa đến điều hòa thân nhiệt.',
    signs: ['Nước tiểu sẫm màu', 'Khô miệng, nứt môi', 'Đau đầu nhẹ'],
    advice: 'Uống rải đều trong ngày, tăng lượng nước khi trời nóng hoặc vận động nhiều; người có bệnh thận hay tim cần hỏi bác sĩ.',
  }),
  article('Tiêm chủng cho trẻ: lịch và lưu ý', 'Theo dõi sau tiêm trong 30 phút đầu.', ['sức khỏe', 'trẻ em', 'phòng bệnh'], {
    intro: 'Tiêm chủng đúng lịch giúp trẻ phòng được nhiều bệnh truyền nhiễm nguy hiểm.',
    signs: ['Sốt trên 38,5 độ sau tiêm', 'Quấy khóc không dứt', 'Sưng đỏ lan rộng tại chỗ tiêm'],
    advice: 'Mang sổ tiêm chủng, thông báo tiền sử dị ứng, ở lại theo dõi 30 phút và liên hệ cơ sở y tế khi có phản ứng bất thường.',
  }),
];

/** Bài rất dài: sát trần 20.000 ký tự (kiểm cuộn trang và độ rộng ở 375 px). Dựng từ các đoạn lặp có đánh số để nhận ra chỗ đang xem. */
export function buildLongArticle() {
  const blocks = [];
  let chars = 0;
  for (let i = 1; chars < 19_400; i += 1) {
    const heading = `## Phần ${i}: ghi chú về thói quen lành mạnh`;
    const paragraph = `Đoạn ${i}. Duy trì giấc ngủ đều đặn, ăn uống cân đối, vận động vừa sức và khám sức khỏe định kỳ là nền tảng để sống khỏe lâu dài. Mỗi thay đổi nhỏ, lặp lại mỗi ngày, tạo nên khác biệt lớn theo năm tháng.`;
    const list = `- Ý ${i}.1: uống đủ nước\n- Ý ${i}.2: đi bộ mỗi ngày\n- Ý ${i}.3: ngủ đủ giấc`;
    const block = `${heading}\n\n${paragraph}\n\n${list}`;
    blocks.push(block);
    chars += block.length + 2;
  }
  return {
    tieuDe: 'Bài rất dài: cẩm nang thói quen sống khỏe (kiểm tra cuộn trang)',
    moTaNgan: 'Bài dài gần 20.000 ký tự để kiểm tra cuộn trang, độ rộng và hiệu năng dựng nội dung.',
    hashtag: ['sức khỏe', 'phòng bệnh'],
    noiDung: blocks.join('\n\n').normalize('NFC'),
  };
}

/** Bài chứa nội dung độc hại: phải hiện thành CHỮ ở mọi nơi (ABK-05). Có chuỗi 300 ký tự không khoảng trắng để thử tràn ngang ở 375 px. */
export const MALICIOUS_ARTICLE = {
  tieuDe: '<script>alert("tieu-de")</script> Bài kiểm tra nội dung độc hại & ký tự đặc biệt',
  moTaNgan: 'Mô tả có <b>thẻ</b>, "dấu nháy", \'nháy đơn\', &amp; và <img src=x onerror=alert("mo-ta")>.',
  hashtag: ['sức khỏe', 'phòng bệnh'],
  noiDung: [
    'Đoạn một có thẻ <script>alert("noi-dung")</script> ngay trong chữ.',
    '## Tiêu đề phụ có <img src=x onerror=alert("tieu-de-phu")>',
    [
      '- <img src=x onerror=alert("danh-sach")>',
      '- javascript:alert("lien-ket")',
      '- [bấm vào đây](javascript:alert("markdown"))',
      '- <a href="javascript:alert(1)">liên kết HTML</a>',
      '- <iframe src="https://example.invalid"></iframe>',
      '- Ký tự đặc biệt: & < > " \' \\ / % _ ! * ` ~ { } [ ] ( )',
      '- Emoji: 😀 🩺 💊 và chữ có dấu: Việt Nam, đường, ước, ẩm, ở',
    ].join('\n'),
    `Chuỗi dài không khoảng trắng: ${'x'.repeat(300)}`,
    'Đoạn cuối: nếu bạn thấy hộp thoại cảnh báo hiện ra thì nội dung đã bị dựng thành HTML, đó là lỗi.',
  ].join('\n\n'),
};

/** Hai bài dành riêng cho kiểm tay: ĐƯỢC PHÉP ghi (đánh giá, ẩn) vì tiêu đề nêu rõ. Mọi bài khác chỉ xem. */
export const DESIGNATED_ARTICLES = [
  {
    key: 'abk06',
    tieuDe: 'ABK-06 Bài để đánh giá (được phép ghi)',
    moTaNgan: 'Bài dành riêng để thử nút Thích và Không thích.',
    hashtag: ['sức khỏe', 'phòng bệnh'],
    noiDung: compose({
      intro: 'Bài này chỉ dùng để kiểm tay đánh giá Thích và Không thích (ABK-06).',
      signs: ['Khách chỉ thấy lời nhắc đăng nhập', 'Bệnh nhân bấm được cả hai nút', 'Bác sĩ chỉ thấy số đếm'],
      advice: 'Mọi thao tác ghi của ABK-06 chỉ được làm trên bài này.',
    }),
  },
  {
    key: 'abk02',
    tieuDe: 'ABK-02 Bài để ẩn thử (được phép ghi)',
    moTaNgan: 'Bài dành riêng để thử ẩn rồi khôi phục (bài ẩn phải biến mất khỏi công khai ngay).',
    hashtag: ['sức khỏe', 'phòng bệnh'],
    noiDung: compose({
      intro: 'Bài này chỉ dùng để kiểm tay việc lưu trữ (ẩn) và khôi phục bài viết (ABK-01, ABK-02).',
      signs: ['Đang đã xuất bản: hiện ở danh sách công khai', 'Sau khi lưu trữ: biến mất khỏi công khai ngay', 'Sau khi khôi phục về nháp: vẫn chưa hiện'],
      advice: 'Mọi thao tác đổi trạng thái của ABK-02 chỉ được làm trên bài này.',
    }),
  },
];

/** Bản nháp: không được lộ ở công khai (ABQ-03, ABQ-04). */
export const DRAFT_ARTICLES = [
  article('Bản nháp 1: chưa xuất bản (không được hiện ở công khai)', 'Bản nháp để kiểm tra bài chưa xuất bản không lộ ra ngoài.', ['sức khỏe'], {
    intro: 'Bài nháp thứ nhất.',
    signs: ['Chỉ Quản trị viên Toàn hệ thống thấy', 'Không có ở danh sách công khai', 'Mở bằng mã bài ra 404'],
    advice: 'Dùng để đối chiếu ABK-02.',
  }),
  article('Bản nháp 2: có thẻ riêng', 'Bản nháp có thẻ chỉ mình nó dùng.', ['bản nháp riêng'], {
    intro: 'Bài nháp thứ hai, gắn thẻ "bản nháp riêng".',
    signs: ['Thẻ này không được hiện ở chip thẻ công khai', 'Danh sách quản trị vẫn lọc được', 'Gợi ý thẻ có thẻ này'],
    advice: 'Dùng để kiểm tra thẻ chỉ có ở bài chưa xuất bản.',
  }),
  article('Bản nháp 3: ngắn', 'Bản nháp ngắn.', ['sức khỏe'], {
    intro: 'Bài nháp thứ ba.',
    signs: ['Một dấu hiệu'],
    advice: 'Dùng để đủ ba bản nháp.',
  }),
];

/** Bài lưu trữ (tạo bằng cách xuất bản rồi chuyển sang Lưu trữ): công khai phải ra 404 "Bài viết không còn tồn tại…". */
export const ARCHIVED_ARTICLES = [
  article('Bài đã lưu trữ 1 (không được hiện ở công khai)', 'Bài từng xuất bản rồi bị ẩn.', ['sức khỏe'], {
    intro: 'Bài lưu trữ thứ nhất.',
    signs: ['Không có ở danh sách công khai', 'Mở bằng mã bài ra thông báo không còn tồn tại', 'Quản trị viên khôi phục về Bản nháp được'],
    advice: 'Dùng để kiểm tra 404 cùng thân cho mọi lý do.',
  }),
  article('Bài đã lưu trữ 2 (không được hiện ở công khai)', 'Bài lưu trữ thứ hai.', ['phòng bệnh'], {
    intro: 'Bài lưu trữ thứ hai.',
    signs: ['Thẻ "phòng bệnh" vẫn có bài đã xuất bản khác', 'Không lộ ở công khai'],
    advice: 'Dùng để kiểm tra số bài theo thẻ chỉ tính bài đã xuất bản.',
  }),
];

/** Phiếu của Bệnh nhân mẫu: [chỉ số trong NORMAL_ARTICLES, loại]. Để khách và Bác sĩ thấy số đếm khác 0 ở vài bài. */
export const SAMPLE_RATINGS = [
  [0, 'Thich'],
  [1, 'Thich'],
  [2, 'KhongThich'],
];
