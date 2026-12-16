/* 內建開箱即用範例資料（虛構書目與作者，僅供體驗互動流程） */
(function () {
  const day = 86400000;
  const ago = (d, h) => new Date(Date.now() - d * day - (h || 0) * 3600000).toISOString();
  const ahead = (d) => new Date(Date.now() + d * day).toISOString();
  /* 範例插圖（SVG data URI，在 Gmail 模式中顯示為郵件附件） */
  const svg = (s) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  const FIG_AXIS = svg('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><rect width="640" height="360" fill="#FBF7EE"/><line x1="60" y1="300" x2="600" y2="300" stroke="#2C261E" stroke-width="2"/><line x1="60" y1="300" x2="60" y2="40" stroke="#2C261E" stroke-width="2"/><text x="330" y="340" font-size="18" text-anchor="middle" fill="#2C261E" font-family="serif">經濟資本 →</text><text x="28" y="170" font-size="18" fill="#2C261E" font-family="serif" transform="rotate(-90 28 170)" text-anchor="middle">文化資本 →</text><g font-family="serif" font-size="16" fill="#1F1F1F"><circle cx="160" cy="110" r="9" fill="#7627BB"/><text x="176" y="115">慢食、小份量、器皿講究</text><circle cx="470" cy="90" r="9" fill="#1967D2"/><text x="370" y="72">精品餐廳的異國料理</text><circle cx="480" cy="250" r="9" fill="#B06000"/><text x="380" y="235">豐盛宴席</text><circle cx="150" cy="255" r="9" fill="#137333"/><text x="168" y="260">家常、飽足</text></g></svg>');
  const FIG_SCRAP = svg('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><rect width="640" height="400" fill="#F2F4F7"/><rect x="70" y="40" width="500" height="320" fill="#fff" stroke="#C4C7C5"/><rect x="100" y="70" width="180" height="130" fill="#E8F0FE" transform="rotate(-4 190 135)"/><rect x="320" y="80" width="210" height="110" fill="#FEF7E0" transform="rotate(3 425 135)"/><rect x="120" y="230" width="140" height="100" fill="#FCE8E6" transform="rotate(5 190 280)"/><g stroke="#444746" stroke-width="2"><line x1="300" y1="240" x2="540" y2="240"/><line x1="300" y1="265" x2="520" y2="265"/><line x1="300" y1="290" x2="530" y2="290"/><line x1="300" y1="315" x2="470" y2="315"/></g><text x="320" y="385" text-anchor="middle" font-size="16" fill="#444746" font-family="serif">Figure 1.1 — A domestic scrapbook page (illustration)</text></svg>');
  const P = (arr) => arr.map((t) => (t.startsWith('<') ? t : '<p>' + t + '</p>')).join('');

  const tags = [
    { id: 't_soc', name: '社會學', color: 'blue' },
    { id: 't_sts', name: 'STS', color: 'green' },
    { id: 't_cul', name: '文化研究', color: 'purple' },
    { id: 't_phi', name: 'Philosophy', color: 'orange' },
    { id: 't_med', name: '媒介研究', color: 'red' },
    { id: 't_met', name: '方法論', color: 'teal' },
  ];

  const docs = [
    {
      id: 'd_taste', format: 'epub', title: '品味的社會考古學：日常物件中的階層痕跡', author: '林語晴', source: '範例學術出版社',
      status: 'inbox', depthCategory: 'deep', isUnread: false, isStarred: true, progressPercent: 42, pageCount: 320,
      tagIds: ['t_soc', 't_cul'], createdAt: ago(60), updatedAt: ago(0, 3), lastSpine: 1,
      chapters: [
        { title: '導論　品味不是天生的', html: '<h1>導論　品味不是天生的</h1>' + P([
          '我們常說某人「有品味」，彷彿那是一種與生俱來的敏銳，像音感或色感一樣無法傳授。然而只要把時間軸拉長，就會發現品味總是被教出來的：在家庭的餐桌上、在學校的美術課裡、在一次次被糾正「這樣搭配不好看」的瞬間。',
          '本書的出發點很簡單：品味是一種被身體記住的分類系統。它讓人在還來不及思考之前，就已經感覺到某樣東西「對」或「不對」。正因為它運作得如此自然，我們才很少追問它從哪裡來、又替誰服務。',
          '<blockquote>品味最有力量的時候，正是它看起來最像個人偏好的時候。</blockquote>',
          '以下各章將從餐桌、客廳、書架與衣櫃出發，進行一種「日常物件的考古」。每一件被保留、被陳列或被丟棄的東西，都像地層裡的陶片，記錄著擁有者想成為怎樣的人，以及他們害怕被誤認為怎樣的人。',
        ]) },
        { title: '第一章　餐桌上的分類學', html: '<h1>第一章　餐桌上的分類學</h1>' + P([
          '飲食是品味最早被訓練的場所。孩子在學會說話之前，就已經在大人的表情裡讀出哪些食物是「好的」，哪些只是「填飽肚子」。這些評價很少被明說，而是透過擺盤、餐具與用餐節奏默默傳遞。',
          '<figure><img src="' + FIG_AXIS + '" alt="圖 1-1 餐桌上的分類軸"></figure>',
          '<h2>一、份量與節制</h2>',
          '在許多中產家庭的敘事裡，吃得少、吃得慢被視為教養的標誌；相反地，豐盛與飽足則常與勞動身體相連。這種對比並非關於營養，而是關於身體被想像成工具還是作品。',
          '受訪者常提到一種微妙的羞恥：在正式場合不知道該先用哪一支叉子。這種羞恥揭示了品味的雙重功能——它既是區辨他人的標準，也是約束自己的紀律。',
          '<h2>二、異國料理的收編</h2>',
          '當某種原本屬於移民社群的料理進入精品餐廳，它往往被重新命名、去除油膩、縮小份量。品味在此扮演翻譯者的角色：它把「他者的日常」轉譯為「我們的探索」，而翻譯的代價經常由原本的料理人承擔。',
        ]) },
        { title: '第二章　收藏、陳列與自我敘事', html: '<h1>第二章　收藏、陳列與自我敘事</h1>' + P([
          '如果說餐桌訓練的是身體，那麼客廳的書架與展示櫃訓練的就是目光。被放在視線高度的物件，是主人希望訪客看見的自我；被收進抽屜的，則是不願被誤讀的過去。',
          '收藏從來不只是累積。每一次的選擇都伴隨著排除，而排除的邏輯往往比收藏本身更能說明一個人的位置。',
          '<blockquote>陳列是一種沉默的自傳，它只寫下作者願意被引用的段落。</blockquote>',
          '在數位時代，書架被轉移到社群頁面上，策展的節奏變得更快，觀眾也更不可預測。但核心機制沒有改變：我們仍然透過物件，向他人也向自己講述一個關於「我是誰」的故事。',
        ]) },
      ],
    },
    {
      id: 'd_archive', format: 'epub', title: 'Archives of Feeling: Memory, Media, and the Intimate Public', author: 'Eleanor Vance', source: 'Example University Press',
      status: 'inbox', depthCategory: 'deep', isUnread: true, isStarred: false, progressPercent: 0, pageCount: 286,
      tagIds: ['t_med', 't_cul'], createdAt: ago(5), updatedAt: ago(1, 2),
      chapters: [
        { title: 'Introduction: The Feeling of Records', html: '<h1>Introduction: The Feeling of Records</h1>' + P([
          'We tend to imagine archives as cold places: climate-controlled rooms, acid-free boxes, finding aids written in the passive voice. Yet anyone who has opened a box of old letters knows that records are rarely neutral. They tremble with the feelings of the people who kept them.',
          'This book proposes that we read archives not only for what they document but for how they ask to be felt. A pressed flower in a diary, a voicemail saved for a decade, a folder of screenshots titled simply "us" — these are records whose primary function is affective rather than evidentiary.',
          '<blockquote>An archive of feeling is less a storehouse of facts than a rehearsal space for remembering together.</blockquote>',
          'Throughout, I use the phrase "intimate public" to describe communities that form around shared emotional records, from fan forums to grief groups to the comment sections beneath family photographs.',
        ]) },
        { title: 'Chapter 1: Scrapbooks and the Domestic Archive', html: '<h1>Chapter 1: Scrapbooks and the Domestic Archive</h1>' + P([
          'The scrapbook is perhaps the most democratic archival form. It requires no institution, no training, and no permission. Glue, scissors, and a sense that something is worth keeping are enough.',
          '<figure><img src="' + FIG_SCRAP + '" alt="Figure 1.1 scrapbook page"></figure>',
          'What distinguishes the scrapbook from the museum is not scale but authority. In the domestic archive, the keeper is also the curator, the cataloguer, and the primary audience. The result is an object that is at once deeply personal and strangely legible to strangers.',
          'Many of the scrapbooks I examined were made by women whose labor otherwise left few written traces. Their pages offer a counter-history: not of events, but of attention — of what was noticed, cut out, and saved.',
        ]) },
        { title: 'Chapter 2: Platforms as Memory Machines', html: '<h1>Chapter 2: Platforms as Memory Machines</h1>' + P([
          'Contemporary platforms remember on our behalf. They resurface photographs on anniversaries, compile "year in review" videos, and nudge us to repost what we once said. Memory becomes a feature, scheduled and optimized.',
          'The danger is not that platforms remember too much, but that they remember according to a logic of engagement. What returns to us is what is likely to make us return.',
          'To read platforms as archives of feeling, then, is to ask whose feelings are being archived, and whose are being harvested.',
        ]) },
      ],
    },
    {
      id: 'd_slow', format: 'epub', title: '慢讀的技藝：數位時代的注意力倫理', author: '周以謙', source: '範例人文出版',
      status: 'inbox', depthCategory: 'deep', isUnread: false, isStarred: true, progressPercent: 78, pageCount: 212,
      tagIds: ['t_phi', 't_met'], createdAt: ago(120), updatedAt: ago(2), lastSpine: 2,
      chapters: [
        { title: '序　為什麼要慢', html: '<h1>序　為什麼要慢</h1>' + P([
          '快速閱讀讓我們得以處理更多資訊，卻也讓我們越來越難被任何一段文字真正改變。速度本身並非罪過，問題在於，當所有文字都以同一種速度被掃過，我們便失去了分辨輕重的能力。',
          '慢讀不是一種懷舊，而是一種選擇：選擇讓某些文字在自己身上停留得久一點，久到它能夠反駁我們原本的想法。',
        ]) },
        { title: '第一章　注意力作為一種道德能力', html: '<h1>第一章　注意力作為一種道德能力</h1>' + P([
          '注意力常被描述為一種稀缺資源，彷彿它只是可以被分配、被爭奪的數量。但注意力也有質地：專注地看一個人，與漫不經心地瞥他一眼，是兩種截然不同的對待。',
          '<blockquote>真正的注意，是暫時把自己放在一旁，讓對象以它自己的方式出現。</blockquote>',
          '閱讀因此是一種倫理練習。當我們耐心地跟隨一個陌生的論證，即使它令人不安，我們也在練習如何對待與自己不同的心靈。',
          '這種練習無法被外包給摘要或演算法。摘要告訴我們文章說了什麼，卻無法替我們經歷被一段文字說服、抵抗、最後部分讓步的過程。',
        ]) },
        { title: '第二章　重讀：與自己的舊筆記對話', html: '<h1>第二章　重讀：與自己的舊筆記對話</h1>' + P([
          '重讀一本書時，最令人驚訝的往往不是書，而是自己當年畫下的線。那些曾經覺得無比重要的句子，如今看來平淡；而被忽略的段落，卻在多年後突然發光。',
          '舊筆記因此是一面延遲的鏡子。它讓我們看見過去的自己如何理解世界，也提醒我們理解本身是一個持續修正的過程。',
          '建議讀者在每一次重讀時都寫下新的筆記，並且不要刪除舊的。讓不同時期的自己在頁邊彼此爭論，正是思想得以生長的方式。',
        ]) },
      ],
    },
    {
      id: 'd_infra', format: 'pdf', title: 'Infrastructures of Attention: Notes Toward a Sociotechnical Reading', author: 'Mara Ellison', source: 'Journal of Example Media Studies',
      status: 'inbox', depthCategory: 'deep', isUnread: true, isStarred: false, progressPercent: 0, pageCount: 24,
      tagIds: ['t_sts', 't_med'], createdAt: ago(3), updatedAt: ago(3),
      chapters: [
        { title: 'Abstract & 1. Introduction', html: '<h1>Infrastructures of Attention</h1><h2>Abstract</h2>' + P([
          'This article argues that reading interfaces are not neutral windows onto texts but infrastructures that shape what counts as reading. Drawing on interviews with designers of e-reading software, I show how features such as progress bars, highlight sharing, and estimated reading time encode particular theories of attention.',
          '<h2>1. Introduction</h2>',
          'Infrastructure is usually noticed only when it breaks. A progress bar that freezes, a highlight that disappears after an update, a bookmark that lands on the wrong page — these small failures reveal how much our reading depends on invisible coordination between files, formats, and devices.',
        ]) },
        { title: '2. Reading Interfaces as Infrastructure', html: '<h2>2. Reading Interfaces as Infrastructure</h2>' + P([
          'Designers I interviewed frequently described their work as "getting out of the way." Yet every decision about margins, font size, and pagination is also a decision about how long a reader will stay with a page.',
          'Estimated reading time is a telling example. By converting a text into minutes, the interface frames reading as a task to be scheduled, compared, and completed — a framing borrowed from productivity software rather than from the humanities.',
        ]) },
        { title: '3. Conclusion', html: '<h2>3. Conclusion</h2>' + P([
          'A sociotechnical reading asks not only what a text means, but what the reading environment makes easy, difficult, or unthinkable. Such questions matter for scholars, who increasingly read through the same commercial interfaces they critique.',
        ]) },
      ],
    },
    {
      id: 'd_collect', format: 'web', title: '收藏癖與自我敘事：一份田野札記', author: '許芝庭', source: '範例評論網',
      status: 'inbox', depthCategory: 'short', isUnread: false, isStarred: false, progressPercent: 100, pageCount: 6,
      tagIds: ['t_cul'], createdAt: ago(9), updatedAt: ago(4),
      chapters: [
        { title: '收藏癖與自我敘事', html: '<h1>收藏癖與自我敘事：一份田野札記</h1>' + P([
          '在二手市集待了三個月，我學到的第一件事是：收藏家很少談論價格，他們談論的是「緣分」。一件物品之所以值得收，是因為它在對的時間出現在對的人面前。',
          '這種敘事讓收藏從消費行為轉化為命運的見證。收藏家不是買下了一只舊茶杯，而是「被它選中」。',
          '然而緣分的語言也遮蔽了資源的差異：誰有時間每週逛市集、誰有空間存放這些物件、誰的家人不會把它們當成雜物丟掉。',
          '我開始覺得，收藏最動人的地方不在物件本身，而在收藏者如何用物件把零散的人生縫成一個有意義的故事。',
        ]) },
      ],
    },
    {
      id: 'd_margin', format: 'md', title: 'The Marginalia Letter #42 — On Re-reading', author: 'Theo Marsh', source: 'marginalia.example',
      status: 'inbox', depthCategory: 'short', isUnread: true, isStarred: false, progressPercent: 0, pageCount: 4,
      tagIds: ['t_met'], createdAt: ago(1, 5), updatedAt: ago(1, 5),
      chapters: [
        { title: 'On Re-reading', html: '<h1>On Re-reading</h1>' + P([
          'Every December I re-read one book I loved at twenty. It is the cheapest form of time travel I know.',
          'The book never changes, of course. What changes is the set of sentences that seem to be underlined in invisible ink — the ones that suddenly speak to whatever I am living through now.',
          'This year I noticed my old marginal notes were mostly exclamation marks. Enthusiasm, but no argument. I wrote new notes in a different color, and found myself disagreeing with both the author and my younger self.',
          'Try it: pick a book, keep your old notes, and add new ones. The conversation is the point.',
        ]) },
      ],
    },
    {
      id: 'd_sts', format: 'epub', title: '技術物的政治：STS 導論講義', author: '陳柏宇', source: '範例大學出版中心',
      status: 'snoozed', snoozeUntil: ahead(6), depthCategory: 'deep', isUnread: false, isStarred: false, progressPercent: 15, pageCount: 198,
      tagIds: ['t_sts', 't_soc'], createdAt: ago(40), updatedAt: ago(12),
      chapters: [
        { title: '第一講　技術物有沒有政治？', html: '<h1>第一講　技術物有沒有政治？</h1>' + P([
          '一座橋的高度、一扇門的寬度、一個表單的必填欄位，看起來都是純粹的技術決定。但只要問一句「這個設計讓誰比較方便、讓誰比較困難」，技術物的政治性便浮現出來。',
          '科技與社會研究（STS）的基本態度，是拒絕把技術當成社會之外的中立工具。技術與社會彼此構成，就像鞋子與走路的方式彼此塑造。',
        ]) },
        { title: '第二講　標準化與看不見的勞動', html: '<h1>第二講　標準化與看不見的勞動</h1>' + P([
          '標準讓不同的系統得以互通，卻也要求所有不符合標準的事物被修剪、翻譯或排除。每一個順利運作的標準背後，都有人負責處理那些「例外」。',
          '這些維護與修補的勞動通常不被看見，直到它們停止。STS 提醒我們，基礎設施的穩定其實是被持續生產出來的。',
        ]) },
      ],
    },
    {
      id: 'd_visual', format: 'epub', title: '影像、凝視與日常：視覺文化十講', author: '王思妤', source: '範例藝術出版',
      status: 'archived', depthCategory: 'deep', isUnread: false, isStarred: false, progressPercent: 100, pageCount: 240,
      tagIds: ['t_med'], createdAt: ago(200), updatedAt: ago(30),
      chapters: [
        { title: '第一講　誰在看，誰被看', html: '<h1>第一講　誰在看，誰被看</h1>' + P([
          '每一張影像都隱含一個觀看位置。當我們說一張照片「很自然」，往往只是因為我們早已習慣站在拍攝者的位置上。',
          '視覺文化研究的任務，是讓這個位置重新變得可見：它屬於誰、排除了誰，又如何在日常中被不斷複製。',
        ]) },
        { title: '第二講　自拍與自我策展', html: '<h1>第二講　自拍與自我策展</h1>' + P([
          '自拍讓被看者第一次同時握有相機。這並未消除凝視，而是把凝視內化為一種自我管理：我們學會用他人的眼光預先修整自己。',
        ]) },
      ],
    },
  ];

  /* 綜合筆記與草稿（以 md 格式文獻呈現；Threads 中為獨立串文） */
  const noteDocs = [
    {
      id: 'n_triangle', format: 'md', isNote: true, title: '綜合筆記｜品味、收藏與記憶的三角關係', author: '我', source: '個人筆記',
      status: 'inbox', depthCategory: 'short', isUnread: false, isStarred: false, progressPercent: 0, pageCount: 1,
      tagIds: ['t_cul'], createdAt: ago(2, 4), updatedAt: ago(2, 4), quote: { docId: 'd_collect', hlId: 'h_collect1' },
      noteBody: '---\ntitle: 品味、收藏與記憶的三角關係\ntags: [文化研究]\n---\n把三本書放在一起讀，出現一個共同的問題：**物件如何替人說話？**\n\n- [[品味的社會考古學]] 把陳列看成「沉默的自傳」\n- [[Archives of Feeling]] 把私人檔案看成情感的排練場\n- [[收藏癖與自我敘事]] 則補上田野中的「緣分」語言\n\n> 下一步：比較三者如何處理「被丟棄的東西」。',
    },
    {
      id: 'n_draft', format: 'md', isNote: true, title: '草稿｜重讀方法的備忘', author: '我', source: '個人筆記',
      status: 'draft', depthCategory: 'short', isUnread: false, isStarred: false, progressPercent: 0, pageCount: 1,
      tagIds: ['t_met'], createdAt: ago(0, 6), updatedAt: ago(0, 6),
      noteBody: '重讀時用不同顏色劃線：黃＝第一輪、藍＝第二輪。\n\n參考 [[慢讀的技藝]] 第二章與 [[The Marginalia Letter]]。',
    },
  ];
  noteDocs.forEach((n) => (n.chapters = R.epub.chaptersFromMarkdown(n.noteBody, n.title)));

  /* 劃線：以 quotedText 在首次渲染時自動定位並換算 CFI */
  const highlights = [
    { id: 'h_taste1', bookId: 'd_taste', spine: 0, chapterTitle: '導論　品味不是天生的', pageLabel: 'p. 3', quotedText: '品味是一種被身體記住的分類系統', color: 'yellow', createdAt: ago(58) },
    { id: 'h_taste2', bookId: 'd_taste', spine: 0, chapterTitle: '導論　品味不是天生的', pageLabel: 'p. 4', quotedText: '品味最有力量的時候，正是它看起來最像個人偏好的時候。', color: 'blue', createdAt: ago(58) },
    { id: 'h_taste3', bookId: 'd_taste', spine: 1, chapterTitle: '第一章　餐桌上的分類學', pageLabel: 'p. 27', quotedText: '它既是區辨他人的標準，也是約束自己的紀律', color: 'green', createdAt: ago(20) },
    { id: 'h_arch1', bookId: 'd_archive', spine: 0, chapterTitle: 'Introduction', pageLabel: 'p. 2', quotedText: 'An archive of feeling is less a storehouse of facts than a rehearsal space for remembering together.', color: 'pink', createdAt: ago(1, 2) },
    { id: 'h_slow1', bookId: 'd_slow', spine: 1, chapterTitle: '第一章　注意力作為一種道德能力', pageLabel: 'p. 31', quotedText: '真正的注意，是暫時把自己放在一旁，讓對象以它自己的方式出現。', color: 'yellow', createdAt: ago(110) },
    { id: 'h_slow2', bookId: 'd_slow', spine: 2, chapterTitle: '第二章　重讀：與自己的舊筆記對話', pageLabel: 'p. 58', quotedText: '舊筆記因此是一面延遲的鏡子。', color: 'blue', createdAt: ago(2) },
    { id: 'h_infra1', bookId: 'd_infra', spine: 1, chapterTitle: '2. Reading Interfaces as Infrastructure', pageLabel: 'p. 9', quotedText: 'frames reading as a task to be scheduled, compared, and completed', color: 'green', createdAt: ago(2) },
    { id: 'h_collect1', bookId: 'd_collect', spine: 0, chapterTitle: '收藏癖與自我敘事', pageLabel: '¶4', quotedText: '收藏者如何用物件把零散的人生縫成一個有意義的故事', color: 'yellow', createdAt: ago(4) },
    { id: 'h_vis1', bookId: 'd_visual', spine: 1, chapterTitle: '第二講　自拍與自我策展', pageLabel: 'p. 41', quotedText: '我們學會用他人的眼光預先修整自己', color: 'pink', createdAt: ago(35) },
  ];

  /* 多期讀書筆記串（parentNoteId 有值 = 次級分支） */
  const notes = [
    { id: 'nt_t1', bookId: 'd_taste', parentNoteId: null, highlightId: 'h_taste1', contentMarkdown: '第一輪閱讀：作者把品味定義成「被身體記住的分類系統」，這比把品味當成審美判斷更有解釋力。它說明了為什麼品味常常先於理由出現。', isResonated: true, createdAt: ago(58) },
    { id: 'nt_t2', bookId: 'd_taste', parentNoteId: null, highlightId: 'h_taste3', contentMarkdown: '第二輪重讀：餐桌一章其實在講**羞恥**。不知道用哪支叉子的尷尬，就是品味作為紀律的時刻。可以和 [[慢讀的技藝]] 對注意力的討論並讀——兩者都在談身體如何被訓練。', isResonated: false, createdAt: ago(20) },
    { id: 'nt_t2a', bookId: 'd_taste', parentNoteId: 'nt_t2', contentMarkdown: '延伸：羞恥是否也是一種「注意力被迫轉向自己」的經驗？', isResonated: false, createdAt: ago(19) },
    { id: 'nt_t2b', bookId: 'd_taste', parentNoteId: 'nt_t2', contentMarkdown: '反駁修正：不一定。有些人並不在意叉子，這恰恰說明品味的力量取決於你是否想進入那個場域。', isResonated: true, createdAt: ago(18) },
    { id: 'nt_t3', bookId: 'd_taste', parentNoteId: null, contentMarkdown: '第三輪：讀到第二章「陳列是一種沉默的自傳」，想到 [[Archives of Feeling]] 的 intimate public。數位書架讓這本自傳有了留言區。', isResonated: false, createdAt: ago(0, 3) },
    { id: 'nt_s1', bookId: 'd_slow', parentNoteId: null, highlightId: 'h_slow1', contentMarkdown: '注意力有「質地」——這個說法值得保留。專注不是數量，而是一種對待他者的方式。', isResonated: true, createdAt: ago(110) },
    { id: 'nt_s2', bookId: 'd_slow', parentNoteId: null, highlightId: 'h_slow2', contentMarkdown: '重讀時發現自己第一輪的筆記幾乎都在同意作者。這一輪開始有不同意見了：慢讀是否預設了某種有閒的讀者？', isResonated: false, createdAt: ago(2) },
    { id: 'nt_s2a', bookId: 'd_slow', parentNoteId: 'nt_s2', contentMarkdown: '參照 [[收藏癖與自我敘事]] 談到的時間與空間資源，慢讀同樣有階級條件。', isResonated: false, createdAt: ago(2) },
    { id: 'nt_a1', bookId: 'd_archive', parentNoteId: null, highlightId: 'h_arch1', contentMarkdown: 'Rehearsal space 這個比喻很好用：檔案不只保存過去，也讓群體練習如何一起記得。', isResonated: false, createdAt: ago(1, 2) },
    { id: 'nt_i1', bookId: 'd_infra', parentNoteId: null, highlightId: 'h_infra1', contentMarkdown: '有點諷刺：這個閱讀器本身也在顯示「預估閱讀時長」。保持自覺。', isResonated: false, createdAt: ago(2) },
    { id: 'nt_v1', bookId: 'd_visual', parentNoteId: null, highlightId: 'h_vis1', contentMarkdown: '自拍＝凝視的內化。和品味作為「約束自己的紀律」是同一個結構。', isResonated: false, createdAt: ago(35) },
    { id: 'nt_n1', bookId: 'n_triangle', parentNoteId: null, contentMarkdown: '補充：三本書都假設物件「會被看見」。那些從未被展示的收藏呢？', isResonated: false, createdAt: ago(1, 20) },
  ];

  const glossary = [
    { id: 'g1', term: 'intimate public', definition: '圍繞共享情感紀錄而形成的群體；成員未必相識，卻共享感受的語彙。', bookId: 'd_archive', createdAt: ago(1) },
    { id: 'g2', term: '慣習（habitus）', definition: '被身體化的傾向系統，讓人在不經思考時就做出符合其社會位置的判斷。', bookId: 'd_taste', createdAt: ago(50) },
    { id: 'g3', term: 'CFI', definition: 'EPUB Canonical Fragment Identifier，用來精準標記書中某個位置或範圍的標準語法。', bookId: '', createdAt: ago(3) },
  ];

  /* 附評注的範例論文（評注式 Markdown，首次啟動時以匯入流程載入） */
  const annotatedMd = [
    '---',
    'title: 演算法策展與品味的再分配',
    'author: 范可欣',
    'source: 範例文化研究期刊 · 第 12 卷',
    'tags: [文化研究, 媒介研究]',
    'type: annotated',
    'annotator: 品味讀書會',
    'pages: 18',
    '---',
    '',
    '# 一、前言',
    '',
    '過去十年，推薦演算法逐漸取代編輯、評論家與朋友，成為人們接觸音樂、書籍與影像的第一道關口。本文主張，==演算法策展==^[「策展」在此不是比喻：平台確實在挑選、排序與命名內容，只是挑選者從人變成了模型。] 並沒有消除品味的階層，而是把區辨的工作從「選擇什麼」轉移到「如何被看見」。',
    '',
    '傳統的品味理論強調文化資本的累積與展演[^1]。然而在平台環境中，使用者往往不需要具備任何專業知識，就能獲得看似精緻的推薦清單。這使得「有品味」的外觀變得廉價，而真正稀缺的，是讓自己的偏好被系統正確辨識的能力。',
    '',
    '> [!comment] 品味讀書會 · 2024-03-12',
    '> 這段是全文的核心論點。討論時大家同意「被看見」是關鍵，但對「外觀變得廉價」有保留：精緻的推薦清單不等於能談論它。',
    '>',
    '> > [!comment] 小周 · 2024-03-13',
    '> > 補充：可以對照 [[品味的社會考古學]] 第二章的「陳列」概念。',
    '',
    '# 二、資料化的偏好',
    '',
    '平台把每一次播放、停留與跳過都記錄為訊號。這些訊號被聚合成使用者的「口味輪廓」，並回頭塑造下一次推薦的內容。作者將這個循環稱為==偏好的自我實現==^[注意：作者沒有提供量化證據，這裡比較像理論推演。]：系統預測你喜歡什麼，然後只讓你看到它預測的東西。',
    '',
    '對於擁有大量時間與裝置的使用者而言，這個循環可以被刻意「訓練」；對於零碎使用平台的人而言，輪廓則往往停留在最大眾的類別。品味的差距因此不是消失了，而是被重新編碼為資料品質的差距^[這一點和數位落差研究可以接上。]。',
    '',
    '> [!comment] 品味讀書會 · 2024-03-12',
    '> 「資料品質的差距」是本文最有原創性的概念，建議之後的讀書會專門討論。',
    '',
    '# 三、結論',
    '',
    '演算法策展並非品味的終結，而是品味的再分配。研究者需要追問的，不只是人們喜歡什麼，而是誰有能力讓自己的喜歡被看見。',
    '',
    '[^1]: 這裡指的是文化資本理論中「品味作為區辨」的傳統，作者在第 4 頁有較完整的回顧。',
    '',
    '> [!reply] 2024-03-12 第一輪閱讀 @「把區辨的工作從「選擇什麼」轉移到「如何被看見」」',
    '> 一句話摘要：平台讓「有品味」的門檻降低，卻讓「被辨識」的門檻升高。',
    '>',
    '> > [!reply] 2024-03-20 延伸',
    '> > 這和慢讀的討論有關：被辨識需要持續投入時間，本身就是一種階級條件。參見 [[慢讀的技藝]]。',
    '',
    '> [!reply] 2024-06-02 第二輪重讀',
    '> 重讀後覺得第二節的「訓練演算法」可以做成田野題目：訪談刻意經營推薦頁面的使用者。',
  ].join('\n');

  R.sample = { tags, docs: docs.concat(noteDocs), highlights, notes, glossary, annotatedMd };
})();
