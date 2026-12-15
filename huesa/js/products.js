/* Quy cách sản phẩm và bao bì cho giỏ hàng (bản 0.3.2).
   TẤT CẢ là GIẢ ĐỊNH để chạy thử, chờ trại xác nhận và sửa ở file này.
   unit: quy cách đơn vị (cây/kg, trái/kg); pack: quy cách bao bì; box: cách đóng thùng khi giao. */
(function () {
  const PACK_PHOTO = { src: 'images/intro/p5-thung-rau-s.webp', alt: 'Thùng rau đã đóng gói của trại', credit: 'Ảnh trại cung cấp · ảnh đóng gói mẫu' };
  const BY_CAT = {
    la: { unit: 'Bán theo kg, cây nguyên gốc đã cắt rễ', pack: 'Túi PE có lỗ thoát hơi 500 g hoặc 1 kg, tem ghi tên rau, mã lô, ngày thu hoạch', box: 'Xếp thùng nhựa hoặc carton, lót giấy giữ ẩm; giao xa có đá lạnh' },
    cu: { unit: 'Bán theo kg', pack: 'Túi lưới hoặc khay 500 g – 1 kg, tem mã lô', box: 'Thùng carton có lỗ thông hơi' },
    bong: { unit: 'Bán theo kg', pack: 'Túi PE có lỗ thoát hơi 500 g, tem mã lô', box: 'Thùng nhựa lót giấy giữ ẩm' },
    trai: { unit: 'Bán theo kg', pack: 'Thùng carton 5 kg hoặc 10 kg, lót xốp lưới từng trái', box: 'Thùng carton có lỗ thông hơi, tem mã vườn và ngày thu hái' }
  };
  const BY_VARIETY = {
    'LET-ROM-001': { unit: 'Khoảng 3 cây/kg' },
    'LET-LOL-001': { unit: 'Khoảng 4 – 5 cây/kg' },
    'BRA-PAK-001': { unit: 'Khoảng 6 – 8 cây/kg' },
    'BRA-KAL-001': { unit: 'Bó 250 g, 4 bó/kg' },
    'SPI-OLE-001': { unit: 'Bó 250 g, 4 bó/kg' },
    'COR-SAT-001': { unit: 'Bó 100 g, 10 bó/kg', pack: 'Bó dây chuối hoặc dây thun, 10 bó vào túi PE có lỗ, tem mã lô' },
    'HRB-MIX-001': { unit: 'Bó 100 g, 10 bó/kg' },
    'SOL-LYC-001': { unit: 'Khoảng 8 – 10 trái/kg', pack: 'Khay giấy 500 g bọc màng co, hoặc thùng carton 5 kg' },
    'CUC-SAT-001': { unit: 'Khoảng 4 – 6 trái/kg' },
    'CAP-ANN-001': { unit: 'Khoảng 4 – 5 trái/kg' },
    'GAR-MAN-001': { unit: 'Khoảng 8 – 12 trái/kg', pack: 'Hộp hoặc thùng carton 2 kg, 5 kg' },
    'DUR-ZIB-001': { unit: '1 trái khoảng 2 – 4 kg, bán theo trái hoặc kg', pack: 'Thùng carton 1 – 2 trái, lót xốp, tem ngày thu hái và độ chín' },
    'PAS-EDU-001': { unit: 'Khoảng 12 – 15 trái/kg' },
    'MUS-BAN-001': { unit: 'Bán theo nải, khoảng 1,5 – 2 kg/nải' }
  };
  function spec(crop, catId) {
    return Object.assign({}, BY_CAT[catId] || BY_CAT.la, BY_VARIETY[crop.variety_id] || {});
  }
  window.Products = { spec, PACK_PHOTO };
})();
