-- ============================================================================
-- Ôn thi vào 10 Cô Hòa — IEC Sample Learning Content (v3)
-- Nạp 3 học liệu mẫu chuẩn hóa (1 Bộ Flashcard Từ vựng + 1 Bài Ngữ pháp
-- Interactive + 1 Bài Chiến thuật Đọc hiểu Interactive) + 1 Mã Voucher mẫu.
-- Chạy file này trong Supabase -> SQL Editor SAU KHI chạy migration_v3_packages_learning.sql
-- ============================================================================

-- 1. Bộ Flashcard Từ vựng mẫu (Học thử miễn phí)
insert into public.vocab_decks (id, title, topic, level, description, is_free_preview, order_index, cards)
values (
  'vocab-u1-local-community',
  'Unit 1: Local Community (Cộng đồng địa phương)',
  'Local Community',
  'thcs',
  'Bộ từ vựng trọng tâm Unit 1 Tiếng Anh 9 (Global Success) thường xuất hiện trong câu trắc nghiệm, đọc điền và viết câu thi vào 10.',
  true,
  1,
  $$[
    {
      "id": "vc-u1-1",
      "word": "artisan",
      "phonetic": "/ˌɑː.tɪˈzæn/",
      "part_of_speech": "n",
      "meaning_vi": "nghệ nhân, thợ làm nghề thủ công lành nghề",
      "example_en": "The artisans in Bat Trang village make beautiful ceramic vases by hand.",
      "example_vi": "Các nghệ nhân ở làng Bát Tràng làm những bình gốm rất đẹp bằng tay.",
      "collocations": ["skilled artisan", "local artisan", "artisan craft"],
      "tip": "Hay xuất hiện cùng từ 'handicraft' (đồ thủ công) và 'craft village' (làng nghề)."
    },
    {
      "id": "vc-u1-2",
      "word": "handicraft",
      "phonetic": "/ˈhæn.di.krɑːft/",
      "part_of_speech": "n",
      "meaning_vi": "sản phẩm thủ công mỹ nghệ",
      "example_en": "Tourists love buying traditional handicrafts as souvenirs.",
      "example_vi": "Du khách rất thích mua đồ thủ công truyền thống làm quà lưu niệm.",
      "collocations": ["traditional handicraft", "make handicrafts", "handicraft market"],
      "tip": "Trọng âm rơi vào âm tiết thứ 1 (/ˈhæn-/)."
    },
    {
      "id": "vc-u1-3",
      "word": "preserve",
      "phonetic": "/prɪˈzɜːv/",
      "part_of_speech": "v",
      "meaning_vi": "bảo tồn, gìn giữ",
      "example_en": "We should preserve our traditional crafts for future generations.",
      "example_vi": "Chúng ta nên bảo tồn các nghề thủ công truyền thống cho thế hệ tương lai.",
      "collocations": ["preserve heritage", "preserve traditions", "preservation (n)"],
      "tip": "Thường gặp trong câu đồng nghĩa (CLOSEST in meaning = protect / maintain)."
    },
    {
      "id": "vc-u1-4",
      "word": "speciality",
      "phonetic": "/ˌspeʃ.iˈæl.ə.ti/",
      "part_of_speech": "n",
      "meaning_vi": "đặc sản (địa phương)",
      "example_en": "Bun cha and pho are famous specialities of Ha Noi.",
      "example_vi": "Bún chả và phở là những đặc sản nổi tiếng của Hà Nội.",
      "collocations": ["local speciality", "regional speciality"],
      "tip": "Anh-Anh viết 'speciality', Anh-Mỹ viết 'specialty'."
    },
    {
      "id": "vc-u1-5",
      "word": "facility",
      "phonetic": "/fəˈsɪl.ə.ti/",
      "part_of_speech": "n",
      "meaning_vi": "cơ sở vật chất, tiện ích công cộng",
      "example_en": "Our neighbourhood has modern sports facilities and a public library.",
      "example_vi": "Khu phố chúng tôi có các cơ sở thể thao hiện đại và thư viện công cộng.",
      "collocations": ["public facilities", "sports facilities", "medical facilities"],
      "tip": "Thường dùng ở dạng số nhiều 'facilities'."
    },
    {
      "id": "vc-u1-6",
      "word": "garbage collector",
      "phonetic": "/ˈɡɑː.bɪdʒ kəˌlek.tər/",
      "part_of_speech": "n",
      "meaning_vi": "nhân viên thu gom rác",
      "example_en": "The garbage collector takes our rubbish away every evening.",
      "example_vi": "Nhân viên thu gom rác mang rác đi vào mỗi buổi tối.",
      "collocations": ["take rubbish away", "community helper"],
      "tip": "Gặp trực tiếp ở đề Practice Test 3 câu dựng câu từ gợi ý!"
    },
    {
      "id": "vc-u1-7",
      "word": "pass down",
      "phonetic": "/pɑːs daʊn/",
      "part_of_speech": "phr.v",
      "meaning_vi": "truyền lại (cho thế hệ sau)",
      "example_en": "This pottery technique has been passed down through four generations.",
      "example_vi": "Kỹ thuật làm gốm này đã được truyền lại qua bốn thế hệ.",
      "collocations": ["pass down a craft", "pass down traditions"],
      "tip": "Cụm động từ cực hay thi vào 10 — phân biệt với 'hand down' (đồng nghĩa)."
    },
    {
      "id": "vc-u1-8",
      "word": "get on with",
      "phonetic": "/ɡet ɒn wɪð/",
      "part_of_speech": "phr.v",
      "meaning_vi": "hòa thuận, có quan hệ tốt với ai",
      "example_en": "I get on well with all of my neighbours.",
      "example_vi": "Tôi sống hòa thuận với tất cả hàng xóm của mình.",
      "collocations": ["get on well with sb", "get along with sb"],
      "tip": "Đồng nghĩa với 'have a good relationship with'."
    }
  ]$$::jsonb
)
on conflict (id) do update set
  title = excluded.title,
  topic = excluded.topic,
  description = excluded.description,
  is_free_preview = excluded.is_free_preview,
  order_index = excluded.order_index,
  cards = excluded.cards;

-- 2. Bài học Ngữ pháp Interactive mẫu (Học thử miễn phí)
insert into public.interactive_lessons (id, category, title, subtitle, level, estimated_minutes, is_free_preview, order_index, blocks)
values (
  'gram-wish-conditionals',
  'grammar',
  'Câu ước với WISH & Câu điều kiện (Loại 1, Loại 2)',
  'Chuyên đề ngữ pháp xuất hiện gần như 100% trong đề thi vào 10 (câu trắc nghiệm + viết lại câu đồng nghĩa)',
  'thcs',
  8,
  true,
  1,
  $$[
    {
      "type": "theory",
      "heading": "1. Khi nào dùng câu ước với WISH ở chương trình lớp 9?",
      "body": "Trong đề thi vào 10, câu ước WISH chủ yếu kiểm tra mong ước trái với thực tế ở hiện tại (ví dụ: hiện tại không có xe đạp điện, hiện tại trời đang mưa...). Nguyên tắc vàng là: LÙI MỘT THÌ so với hiện tại.",
      "bullets": [
        "Động từ thường: chia ở Quá khứ đơn (V-ed / cột 2) hoặc phủ định dùng didn't + V.",
        "Động từ to be: ưu tiên dùng WERE cho tất cả các ngôi (I, he, she, it đều dùng were).",
        "Động từ khuyết thiếu: can → could, will → would."
      ]
    },
    {
      "type": "formula",
      "title": "Công thức câu ước ở hiện tại",
      "formula": "S1 + wish(es) + S2 + V2/ed  (to be → were | can → could)",
      "note": "Tuyệt đối KHÔNG dùng will / am / is / are / have sau wish khi ước cho hiện tại.",
      "examples": [
        {"en": "I wish I had an electric bike right now.", "vi": "Ước gì bây giờ mình có một chiếc xe đạp điện."},
        {"en": "I wish I were in the countryside right now.", "vi": "Ước gì lúc này mình đang ở vùng quê."}
      ]
    },
    {
      "type": "quick_check",
      "id": "qc-wish-1",
      "question": "Kiểm tra nhanh: I wish I ______ taller so I could join the school basketball team.",
      "options": {"A": "am", "B": "were", "C": "will be", "D": "have been"},
      "correct_answer": "B",
      "explanation": "Ước điều trái với hiện tại dùng 'were' cho mọi ngôi (kể cả ngôi 'I')."
    },
    {
      "type": "comparison",
      "title": "2. Phân biệt nhanh Câu điều kiện Loại 1 & Loại 2 (và UNLESS)",
      "columns": ["Điều kiện Loại 1 (Có thể xảy ra)", "Điều kiện Loại 2 (Không có thật ở hiện tại)"],
      "rows": [
        ["If + S + V(hiện tại đơn), S + will/can/may + V", "If + S + V2/ed (were), S + would/could + V"],
        ["If it rains, we will stay at home.", "If I were you, I would study harder."],
        ["Unless = If ... not (Unless you pass = If you don't pass)", "Thường gặp câu tường thuật khuyên bảo: 'If I were you...' → advised sb to V"]
      ]
    },
    {
      "type": "tip",
      "title": "Mẹo tránh bẫy khi viết lại câu với UNLESS",
      "content": "Trong mệnh đề sau 'Unless' KHÔNG BAO GIỜ dùng phủ định (không viết 'Unless you don't pass'). Đề cho 'without + V-ing' (VD: You won't get into secondary school without passing your exam) → đổi thành 'Unless you pass your exam, you can't get into secondary school'."
    },
    {
      "type": "quick_check",
      "id": "qc-cond-2",
      "question": "Chọn câu đồng nghĩa: You won't pass the entrance exam without revising carefully.",
      "options": {
        "A": "Unless you don't revise carefully, you won't pass the entrance exam.",
        "B": "If you revise carefully, you won't pass the entrance exam.",
        "C": "Unless you revise carefully, you won't pass the entrance exam.",
        "D": "Unless you revised carefully, you won't pass the entrance exam."
      },
      "correct_answer": "C",
      "explanation": "'without revising carefully' = 'Unless you revise carefully' (sau Unless động từ chia ở thể khẳng định Hiện tại đơn)."
    }
  ]$$::jsonb
)
on conflict (id) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  is_free_preview = excluded.is_free_preview,
  order_index = excluded.order_index,
  blocks = excluded.blocks;

-- 3. Bài học Chiến thuật Đọc hiểu Interactive mẫu (Học thử miễn phí)
insert into public.interactive_lessons (id, category, title, subtitle, level, estimated_minutes, is_free_preview, order_index, blocks)
values (
  'read-strat-6q-and-removed',
  'reading_strategy',
  'Chiến thuật ăn trọn 6 câu Đọc hiểu (31–36) & 4 câu Điền cụm từ (37–40)',
  'Phương pháp đọc nhanh không cần dịch hết từng chữ — tiết kiệm 15 phút và tránh bẫy NOT TRUE',
  'thcs',
  7,
  true,
  1,
  $$[
    {
      "type": "theory",
      "heading": "1. Quy trình 3 bước làm bài Đọc hiểu 6 câu (Câu 31–36)",
      "body": "Sai lầm phổ biến nhất của học sinh lớp 9 là đọc từ đầu đến cuối bài đọc trước rồi mới xem câu hỏi, khiến vừa tốn thời gian vừa quên chi tiết. Hãy đảo ngược thứ tự:",
      "bullets": [
        "Bước 1 (Làm trước): Xử lý ngay các câu từ vựng CLOSEST / OPPOSITE và câu quy chiếu ('The word which/they refers to...') — chỉ cần đọc đúng 1 câu chứa từ gạch chân và câu ngay trước nó.",
        "Bước 2 (Scanning): Làm các câu hỏi chi tiết (According to the passage / NOT TRUE) bằng cách gạch từ khóa (tên riêng, năm, danh từ chính) và dò thẳng vào đoạn chứa từ khóa.",
        "Bước 3 (Làm cuối cùng): Câu 'Main idea' (Ý chính) hoặc 'Best title' (Tiêu đề hay nhất) — lúc này bạn đã nắm toàn bộ ý bài đọc nên chọn chính xác 100%."
      ]
    },
    {
      "type": "comparison",
      "title": "2. Mẹo xử lý nhanh dạng Điền 4 câu/cụm bị lược bỏ (Câu 37–40)",
      "columns": ["Dấu hiệu ngữ pháp ngay chỗ trống", "Loại đáp án cần tìm ngay"],
      "rows": [
        ["Trước chỗ trống là dấu chấm (.), chỗ trống đầu câu", "Chọn đáp án viết HOA chữ cái đầu và là một mệnh đề hoàn chỉnh"],
        ["Trước chỗ trống là dấu phẩy (,) hoặc không có dấu câu", "Chọn cụm bắt đầu bằng chữ thường (and..., to V..., which..., that...)"],
        ["Câu sau có 'It / They / This / These...'", "Đối chiếu xem đại từ đó đang thay cho danh từ nào ở đáp án A–D"]
      ]
    },
    {
      "type": "tip",
      "title": "Bẫy kinh điển ở câu hỏi NOT TRUE",
      "content": "Đề thi vào 10 rất hay gài các từ tuyệt đối như 'no longer' (không còn nữa), 'only' (chỉ), 'never', 'completely replaced' vào đáp án sai. Khi gặp câu hỏi NOT TRUE, hãy kiểm tra các phương án chứa từ tuyệt đối này đầu tiên!"
    },
    {
      "type": "quick_check",
      "id": "qc-read-1",
      "question": "Trong bài đọc có câu: 'Public transportation, like buses or trains, is now widely available, (40) ______.' Dựa vào dấu phẩy trước chỗ trống, phương án nào có cấu trúc khớp nhất?",
      "options": {
        "A": "Cars are becoming more common too.",
        "B": "Boats were used a lot in rivers.",
        "C": "and countries like Viet Nam are developing metro systems in major cities",
        "D": "City life surely has a lot of advantages."
      },
      "correct_answer": "C",
      "explanation": "Trước chỗ trống là dấu phẩy (chưa kết thúc câu) nên cần cụm nối viết thường 'and countries like Viet Nam...'."
    }
  ]$$::jsonb
)
on conflict (id) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  is_free_preview = excluded.is_free_preview,
  order_index = excluded.order_index,
  blocks = excluded.blocks;
