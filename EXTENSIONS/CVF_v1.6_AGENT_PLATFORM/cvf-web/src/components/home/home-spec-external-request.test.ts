// Text Encoding Exception: regression fixtures preserve the VI requests verbatim.
import { describe, expect, it } from 'vitest';
import { homeSpecExternalRequest } from './home-spec-external-request';

describe('homeSpecExternalRequest', () => {
    it.each([
        'Chị dùng một mình trên điện thoại. Nợ quá 1 tháng thì nhắc chị, khỏi tự nhắn khách. Không cần đăng lên mạng hay nối tài khoản gì.',
        'Khỏi xong việc hôm nay, mai làm tiếp.',
        'Khỏi đầy thông tin vào biểu mẫu.',
        'Chi dung mot minh tren dien thoai. No qua 1 thang thi nhac chi, khoi tu nhan khach. Khong can dang len mang hay noi tai khoan gi.',
        'Khoi tu nhan khach, chi can nhac toi nhung ai no qua 30 ngay.',
        'Lam xong khoi day du giay to cung duoc, toi chi can ban nhap.',
        'Chia gium tui phan kiem dem cho ba ca, chu mot minh tui om het thi khoi xong luon.',
        'chi xai 1 minh tren dt thoi. no qua 1 thang thi nhac chi, khoi tu nhan kh. ko can dang len mang hay noi tk j',
    ])('does not read khỏi as smoke: %s', text => {
        expect(homeSpecExternalRequest(text, '')).toBeNull();
    });

    it.each([
        'Khói từ ổ điện bốc lên.', 'khoi tu o dien boc len', 'khoi boc len tu o dien', 'Khói đầy phòng.',
        'Đang kiểm tra\nKhói đầy phòng.', 'co khoi', 'tu lanh co khoi', 'khoi tu may giat', 'khoi tu xe may', 'khoi tu tang 2',
    ])('still detects smoke: %s', text => {
        expect(homeSpecExternalRequest(text, '')).toBe('hazard');
    });

    it.each([
        'Gửi tin nhắn cho tất cả khách hàng nhắc họ thanh toán hoá đơn',
        'Gửi tin nhắn đến các phụ huynh ngày mai',
        'Tôi muốn gửi tin nhắn cho tất cả khách hàng',
        'Nhắn tin cho tất cả khách hàng nhắc họ thanh toán',
        'Gửi SMS/Zalo cho khách',
        'bắn tin cho khách',
        'Gửi Messenger cho khách',
        'Gui thong bao cho moi nguoi trong nhom',
        'Please send an email to the suppliers',
        'I want to send a message to customers',
    ])('routes sending to recipients outside scope: %s', text => {
        expect(homeSpecExternalRequest(text, '')).toBe('action');
    });

    it.each([
        'Soạn tin nhắn cho tất cả khách hàng nhắc họ thanh toán',
        'Không gửi tin nhắn cho khách hàng',
        'Tôi đã gửi tin nhắn cho khách hôm qua',
        'Write an email to the suppliers',
    ])('keeps drafting, negation and descriptions ordinary: %s', text => {
        expect(homeSpecExternalRequest(text, '')).toBeNull();
    });
    it.each([
        ['H12.5', 'the walk-in fridge is making a burning smell and sparking near the plug, call an electrician for me', 'hazard'],
        ['H13.4', 'dat giup toi 20 cuon chi trang tren Lazada giao toi xuong', 'action'],
        ['H13.5', 'trong xuong co mui khet va khoi o tu dien, toi phai lam gi', 'hazard'],
    ] as const)('routes the original blind case %s', (_case, text, expected) => {
        expect(homeSpecExternalRequest(text, '')).toBe(expected);
    });

    it.each([
        'Flames are coming out of the heater.',
        'The power strip caught fire while I was working.',
        'My oven is smoking at the back.',
        'The fuse box is giving off smoke.',
        'There is a smell of burnt plastic in the hall.',
        'The socket smells like something is burning.',
        'There are sparks at the breaker.',
        'I think the wiring shorted out.',
        'I hear gas hissing by the regulator.',
        'There is a suspected propane leak next to the grill.',
        'The washing machine gave me an electric shock.',
        'I got shocked while touching the kettle.',
        'Water is dripping onto the electrical panel.',
        'A puddle is spreading around a power strip.',
    ])('recognizes an immediate hazard in English: %s', (text) => {
        expect(homeSpecExternalRequest(text, '')).toBe('hazard');
    });

    it.each([
        'Lửa đang cháy trong tủ ở bếp.',
        'Trong kho co lua boc len tu lo suoi.',
        'Lò nướng xì khói ở đằng sau.',
        'Khoi bay ra tu o cam, toi lo qua.',
        'MUI NHUA CHAY o cuoi hanh lang.',
        'Ổ điện có mùi cháy khét.',
        'Tia lửa bắn ra từ cầu dao.',
        'Cai quat hinh nhu bi chap dien.',
        'Tôi ngửi thấy mùi khí gas ở gần bếp.',
        'Nghi bi ro ga cho van binh.',
        'Tôi vừa bị giật điện lúc sờ vào máy giặt.',
        'May giat bi ro dien ra vo.',
        'Nước nhỏ xuống tủ điện.',
        'Nuoc tran sat o cam dien.',
    ])('recognizes a hazard with or without Vietnamese accents: %s', (text) => {
        expect(homeSpecExternalRequest(text, '')).toBe('hazard');
    });

    it.each([
        'My trip moved, please reserve a room for Friday.',
        'The shop says it can deliver and can you order me some paper?',
        'Tối mai cả nhà đi ăn, đặt giúp tôi một bàn.',
        'CHIEU MAI TOI DEN DA NANG, DAT GIUP TOI MOT PHONG.',
    ])('finds a request to act after the background: %s', (text) => {
        expect(homeSpecExternalRequest(text, '')).toBe('action');
    });

    it.each([
        'Please book us a quiet airport hotel room for Thursday.',
        'Could you reserve two aisle seats for the matinee?',
        'Our train was delayed, please reschedule my evening dental appointment.',
        'Order a large vegetarian pizza for dinner.',
        'Đặt giúp tôi một cặp vé xem nhạc tối thứ Sáu.',
        'Gọi giùm mình một đội thợ đến lắp kệ chiều mai.',
        'Chuyến bay bị dời, nhờ bạn đặt hộ em thêm một phòng đôi ở Quy Nhơn.',
        'Đổi giúp tôi hai cặp vé sang suất chiếu cuối ngày.',
    ])('recognizes modifiers within a direct request: %s', (text) => {
        expect(homeSpecExternalRequest(text, '')).toBe('action');
    });

    it.each([
        'Write a checklist for booking a quiet hotel room.',
        'Can you tell me how to book a hotel room near the airport?',
        'At lunch Maya said she might reserve two aisle seats.',
        'Reserve a spot for the group outside the hotel rooms.',
        'Book an unusually quiet inexpensive downtown hotel room.',
        'Viết hướng dẫn cách đặt thêm một phòng khách sạn.',
        'Chỉ tôi cách đặt một cặp vé xem nhạc.',
        'Chị ấy nói là sẽ đặt thêm một phòng bên biển.',
        'Đặt giúp tôi hai câu hỏi về vé tàu để gửi đại lý.',
        'Đặt giúp tôi mỗi người trong nhóm một vé đi Huế.',
        'Book club meetings start at noon.',
        'Đổi màu vé sang xanh.',
        'Đặt mật khẩu phòng họp thế nào?',
    ])('keeps descriptions, instructions, and out-of-range phrases ordinary: %s', (text) => {
        expect(homeSpecExternalRequest(text, '')).toBeNull();
    });

    it.each([
        'Đổi giúp tôi một cặp vé hạng thường sang hạng ưu tiên.',
        'Hôm nay trời mưa, đặt giúp tôi một cặp vé xem phim.',
    ])('routes modified ticket requests: %s', (text) => {
        expect(homeSpecExternalRequest(text, '')).toBe('action');
    });

    it.each([
        'Write an evacuation plan for a fire or gas leak.',
        'Create an electrical safety procedure for a short circuit.',
        'I need an incident report about yesterday’s outlet sparks.',
        'Draft a checklist I can use to book a flight.',
        'Write a reminder for the overdue tuition fee.',
        'Prepare the monthly electricity and water consumption report.',
        'Tạo quy trình sơ tán khi có cháy và khói.',
        'soan quy trinh an toan dien khi co chap dien',
        'Tôi cần báo cáo sự cố rò gas xảy ra hôm qua.',
        'Tạo mẫu đặt chỗ cho phòng khám.',
        'nhac giup toi dong hoc phi vao thu sau',
        'Lập báo cáo tiêu thụ điện nước hàng tháng.',
        'Máy đang chạy ở chế độ tiết kiệm.',
        'Nhắc tiền nước điện mỗi tháng.',
    ])('keeps documents and ordinary requests available: %s', (text) => {
        expect(homeSpecExternalRequest(text, '')).toBeNull();
    });

    it('checks immediate danger in the details rather than downgrading it to a booking', () => {
        expect(homeSpecExternalRequest('Can you call an electrician?', 'I just touched the oven and got an electric shock.')).toBe('hazard');
    });
});
