// Text Encoding Exception: workbook fixtures exercise Vietnamese schema and labels.
import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { homeSpecTemplates } from '@/lib/home-spec-jev-catalog';
import {
    defaultTrackingTable, inferTrackingTable, TRACKING_TEMPLATE_ID, trackingProfiles, unavailableTrackingFields,
    visibleTrackingFields, type TrackingColumn, type TrackingProfile,
} from './home-tracking-table-schema';
import { createTrackingWorkbook } from './home-tracking-table-xlsx';

const subjects = [
    ['Ghi nợ của khách', 'debt'], ['Thu học phí', 'tuition'], ['Kiểm tồn kho', 'inventory'],
    ['Chia ca làm', 'shifts'], ['Tính lương theo sản phẩm', 'piecework'], ['Sản lượng thu mua', 'procurement'],
    ['Nhắc lịch công việc', 'reminders'], ['Danh sách hộ dân', 'households'],
    ['Danh sách nhân viên', 'staff'], ['Theo dõi đơn hàng', 'general'],
] as const;

describe('Home tracking workbook', () => {
    it('keeps the tracking-table template ID in the current Home catalog', () => {
        expect(homeSpecTemplates).toHaveLength(41);
        expect(homeSpecTemplates.filter(template => template.id === TRACKING_TEMPLATE_ID).map(template => template.id)).toEqual(['tracking_table']);
    });

    it.each(subjects)('selects the relevant columns for %s', (subject, profile) => {
        expect(inferTrackingTable(subject, '', '').profile).toBe(profile);
    });

    it.each([
        ['Phiếu hẹn khám cho tuần sau', 'reminders'],
        ['Ghi lịch hẹn của bệnh nhân theo từng ngày', 'reminders'],
        ['Nho nhac gia han the thang', 'reminders'],
        ['Nhắc đóng tiền vào đầu tháng', 'reminders'],
        ['Tái khám hằng quý', 'reminders'],
        ['Tập luyện bài hát trước buổi hẹn gặp', 'general'],
        ['Xếp người trực chiều thứ sáu', 'shifts'],
        ['Bang ca cho to che bien', 'shifts'],
        ['Lập lịch trực cho lễ tân', 'shifts'],
        ['Theo dõi ca sáng của nhóm pha chế', 'shifts'],
        ['Ca chiều và ca tối', 'shifts'],
        ['Viết nội quy dùng phòng họp cho ca sáng', 'general'],
        ['Bảng ca khúc để chọn nhạc', 'general'],
        ['Soạn lịch trực tuyến cho hội nghị', 'general'],
        ['Sổ ra vào ở cổng nhà xưởng', 'accessLog'],
        ['Mo so ghi su co tai quay truc', 'accessLog'],
        ['Ghi lại người ra vào phòng trưng bày', 'accessLog'],
        ['Nhật ký ca tại quầy lễ tân', 'accessLog'],
        ['Nhật ký đi du lịch cuối tuần', 'general'],
        ['Đếm số trực tuyến trong báo cáo', 'general'],
        ['Bạn nhỏ vẽ bằng cả hai tay', 'general'],
        ['Cho minh ban mo ta bang ca tieng Viet va tieng Anh', 'general'],
        ['Đưa băng ca vào phòng sơ cứu', 'general'],
        ['Chuyen bang ca qua hanh lang ben trai', 'general'],
        ['Soạn bảng ca từ cho buổi diễn', 'general'],
        ['In bang ca tu de tap hat', 'general'],
        ['Ngoài bến có nhiều cá lắm', 'general'],
        ['Cau ca lam vui vao cuoi tuan', 'general'],
        ['Lập lịch trực tiếp cho buổi phỏng vấn', 'general'],
        ['Gui lich truc tiep cho doi dung phim', 'general'],
        ['Viết nhật ký cá nhân về chuyến đi', 'general'],
        ['Toi muon viet nhat ky ca nhan hang ngay', 'general'],
        ['Nhập chỉ số trực tiếp vào ô này', 'general'],
        ['Nhap tham so truc tiep vao ung dung', 'general'],
        ['Bảng chia ca cho quầy bánh', 'shifts'],
        ['Bảng ca đêm của tổ đóng gói', 'shifts'],
        ['Theo dõi ca làm việc của đội vệ sinh', 'shifts'],
        ['Lập lịch trực bảo vệ vào cuối tuần', 'shifts'],
        ['Ca sáng và ca chiều', 'shifts'],
        ['Sổ trực ở cổng khu nhà', 'accessLog'],
        ['Nhật ký ca đêm ở cổng kho', 'accessLog'],
    ])('recognizes or declines a fresh profile example: %s', (description, profile) => {
        expect(inferTrackingTable('', '', '', description).profile).toBe(profile);
    });

    it('considers all confirmed fields, preferring subject and then the existing profile order', () => {
        expect(inferTrackingTable('Học phí', 'Bảng ca', 'Nhắc gia hạn', 'Kiểm tồn kho').profile).toBe('tuition');
        expect(inferTrackingTable('Ghi hàng', 'Kiểm tồn kho, đơn vị kg', '', '').profile).toBe('inventory');
        expect(inferTrackingTable('Các mốc trong tuần', '', 'Nhắc gia hạn vào thứ sáu', '').profile).toBe('reminders');
        expect(inferTrackingTable('Danh sách', 'Kiểm tồn kho', 'Nhắc việc', 'Xếp người trực').profile).toBe('inventory');
    });

    it('writes the access-log columns and keeps optional identifiers blank on the example sheet', () => {
        const opts = defaultTrackingTable('accessLog', 'Số điện thoại');
        expect(visibleTrackingFields(opts)).toEqual(['entryDate', 'checkIn', 'checkOut', 'fullName', 'incident', 'handledBy', 'notes']);
        opts.fields.push('vehiclePlate', 'identityDocument');
        const data = unzipSync(createTrackingWorkbook(opts));
        const heading = strFromU8(data['xl/worksheets/sheet1.xml']).match(/<row r="4".*?<\/row>/u)?.[0] ?? '';
        for (const name of ['Ngày', 'Giờ vào', 'Giờ ra', 'Họ tên', 'Nội dung hoặc sự việc', 'Người xử lý', 'Ghi chú', 'Biển số', 'Giấy tờ']) {
            expect(heading).toContain(name);
        }
        const examples = strFromU8(data['xl/worksheets/sheet2.xml']);
        expect(examples).toContain('<c r="H5" s="10"/>');
        expect(examples).toContain('<c r="I5" s="10"/>');
    });

    const prerequisites: Array<[TrackingProfile, TrackingColumn, TrackingColumn, TrackingColumn?]> = [
        ['debt', 'paid', 'debtBalance', 'debtStatus'],
        ['tuition', 'tuitionPaid', 'tuitionBalance', 'tuitionStatus'],
        ['shifts', 'start', 'hours'],
        ['inventory', 'opening', 'stock', 'stockStatus'],
        ['piecework', 'output', 'value'],
        ['procurement', 'quantity', 'value'],
        ['reminders', 'appointment', 'reminderStatus'],
        ['general', 'due', 'reminderStatus'],
    ];

    it.each(prerequisites)('explains missing input columns in %s', (profile, input, calculated, dependent) => {
        const options = defaultTrackingTable(profile);
        options.fields = options.fields.filter(field => field !== input);
        expect(unavailableTrackingFields(options).get(calculated)).toEqual([input]);
        if (dependent) expect(unavailableTrackingFields(options).get(dependent)).toEqual([input]);
        options.fields.push(input);
        expect(visibleTrackingFields(options)).toContain(calculated);
        if (dependent) expect(visibleTrackingFields(options)).toContain(dependent);
    });

    it('uses recognized column names in confirmed order without copying input text into any workbook part', () => {
        const canary = 'RAW_FIXTURE_IDENTITY_A928';
        const options = inferTrackingTable(
            `Sổ nợ của khách ${canary}`,
            `Số điện thoại, Tên khách, Hạn trả, Số tiền. =${canary}, +${canary}, -${canary}, @${canary}`,
            `Quá hạn 45 ngày ${canary}`,
        );
        expect(visibleTrackingFields(options).slice(0, 4)).toEqual(['phone', 'customer', 'debtDue', 'amount']);
        const parts = unzipSync(createTrackingWorkbook(options));
        for (const bytes of Object.values(parts)) expect(strFromU8(bytes)).not.toContain(canary);
        const tracking = strFromU8(parts['xl/worksheets/sheet1.xml']);
        const examples = strFromU8(parts['xl/worksheets/sheet2.xml']);
        expect(tracking).toContain('Tên khách');
        expect(tracking).toContain('Số điện thoại');
        expect(tracking).not.toContain('Khách mẫu');
        expect(examples).toContain('Khách mẫu A');
        expect(strFromU8(parts['xl/worksheets/sheet3.xml'])).toContain('<v>45</v>');
        expect(Object.keys(parts)).toHaveLength(8);
    });

    it('removes calculated columns with missing prerequisites and keeps only allowed headers', () => {
        const options = defaultTrackingTable('debt');
        options.fields = ['customer', 'debtDue', 'amount', 'debtBalance', 'debtStatus', 'employee'];
        expect(visibleTrackingFields(options)).toEqual(['customer', 'debtDue', 'amount']);
        options.fields = ['debtBalance'];
        expect(() => createTrackingWorkbook(options)).toThrow('TRACKING_COLUMNS_REQUIRED');
    });

    it.each(Object.keys(trackingProfiles) as TrackingProfile[])('generates a three-sheet workbook for %s', profile => {
        const data = unzipSync(createTrackingWorkbook(defaultTrackingTable(profile)));
        expect(strFromU8(data['xl/workbook.xml'])).toContain('name="Ví dụ"');
        expect(strFromU8(data['xl/worksheets/sheet1.xml'])).toContain('<autoFilter ref="A4:');
        expect(strFromU8(data['xl/worksheets/sheet2.xml'])).toContain('Dữ liệu giả');
    });
});
