// 📚 題庫：格式和其他遊戲完全相同 { title, tasks: [{ task, correct: [], wrong: [] }] }
// 同一份題目，自動變成 4 種玩法：🃏 翻牌配對、🔗 連連看、🔢 排序挑戰、✏️ 填空挑戰
const Banks = (() => {
  const PRIME = {
    title: '質數挑戰賽',
    tasks: [
      { task: '哪一個是個位數的質數？', correct: ['2', '3', '5', '7'], wrong: ['1', '4', '6', '8', '9'] },
      { task: '哪一個是 10～29 的質數？', correct: ['11', '13', '17', '19', '23', '29'], wrong: ['12', '15', '21', '25', '27'] },
      { task: '哪一個是 30～49 的質數？', correct: ['31', '37', '41', '43', '47'], wrong: ['33', '35', '39', '45', '49'] },
      { task: '哪一個是 50～69 的質數？', correct: ['53', '59', '61', '67'], wrong: ['51', '55', '57', '63', '65', '69'] },
      { task: '哪一個是 70～89 的質數？', correct: ['71', '73', '79', '83', '89'], wrong: ['75', '77', '81', '85', '87'] },
      { task: '哪一個是 90～100 的質數？', correct: ['97'], wrong: ['91', '93', '95', '99'] },
      { task: '尾數是 3，哪一個是質數？', correct: ['3', '13', '23', '43', '53', '73', '83'], wrong: ['33', '63', '93'] },
      { task: '尾數是 7，哪一個是質數？', correct: ['7', '17', '37', '47', '67', '97'], wrong: ['27', '57', '77', '87'] },
      { task: '尾數是 9，哪一個是質數？', correct: ['19', '29', '59', '79', '89'], wrong: ['9', '39', '49', '69', '99'] },
      { task: '小心陷阱！哪一個才是質數？', correct: ['41', '43', '61', '71'], wrong: ['51', '57', '87', '91'] },
    ],
  };

  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const uniq = (a) => [...new Set((a || []).map(x => String(x).trim()).filter(Boolean))];
  const plain = (s) => String(s).split('|')[0].replace(/[（(][\u3105-\u3129\u02CA\u02C7\u02CB\u02D9\s]+[)）]/g, '').trim();
  const isNum = (s) => /^-?\d+(\.\d+)?$/.test(plain(s).replace(/,/g, ''));
  const num = (s) => parseFloat(plain(s).replace(/,/g, ''));

  // 卡片上的題目盡量短：「哪一個是 10～29 的質數？」→「10～29 的質數」
  function shortTask(t) {
    let s = String(t || '').trim();
    s = s.replace(/\s*[=＝]\s*[?？]?\s*$/, '').replace(/[？?！!。]+$/, '');
    s = s.replace(/(請問|請找出|找出|請選出|選出)?(哪一個|哪個|哪些|哪一種|什麼|誰)(才是|是|屬於|為)?/g, '').replace(/^[，,、\s]+|[，,、\s]+$/g, '');
    return s || String(t || '').trim();
  }

  // 九九乘法 → 轉成一般題庫，4 種玩法都能用
  function timesBank() {
    const tasks = [];
    for (let a = 2; a <= 9; a++) for (let b = 2; b <= 9; b++) {
      const ans = a * b;
      const near = uniq([a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, ans + 1, ans - 1, ans + 10, ans - 10, a + b]).map(Number).filter(v => v > 0 && v !== ans);
      tasks.push({ task: `${a} × ${b} = ?`, correct: [String(ans)], wrong: shuffle(near).slice(0, 4).map(String) });
    }
    return { title: '九九乘法', tasks };
  }

  // 解析貼上的題目（任務／正確／錯誤 三行一組；也接受「題目｜正確｜錯1,錯2」一行一題）
  function parsePaste(txt) {
    const tasks = []; let cur = null;
    const split = (s) => uniq(s.split(/[,，、;；\/]/));
    String(txt || '').split(/\r?\n/).forEach(line => {
      const l = line.trim(); if (!l) return;
      const bar = l.split(/[|｜]/);
      if (bar.length >= 3) { tasks.push({ task: bar[0].trim(), correct: split(bar[1]), wrong: split(bar.slice(2).join(',')) }); cur = null; return; }
      const m = l.match(/^(任務|題目|問題|Q)\s*[:：]\s*(.*)$/i);
      if (m) { cur = { task: m[2].trim(), correct: [], wrong: [] }; tasks.push(cur); return; }
      const c = l.match(/^(正確|正解|答案|對|A)\s*[:：]\s*(.*)$/i);
      if (c && cur) { cur.correct.push(...split(c[2])); return; }
      const w = l.match(/^(錯誤|陷阱|錯|干擾|W)\s*[:：]\s*(.*)$/i);
      if (w && cur) { cur.wrong.push(...split(w[2])); return; }
    });
    return { title: '自訂題目', tasks: tasks.filter(t => t.task && t.correct.length) };
  }
  const cleanTasks = (bank) => (bank.tasks || []).filter(t => t && t.task && uniq(t.correct).length);
  // 配對／填空：優先用「不是排序題」的題目（排序題的答案彼此是一串，拿來配對或填空比較怪）
  const nonSeq = (bank, min) => { const all = cleanTasks(bank), ns = all.filter(t => !SEQ_KEY.test(t.task)); return ns.length >= min ? ns : all; };

  // ---------- 配對：挑 k 個不同的題目，每題配 1 個「只屬於它」的答案 ----------
  function pickPairs(bank, k) {
    const tasks = shuffle(nonSeq(bank, 3));
    const pairs = [], usedAns = new Set(), usedTask = new Set();
    for (const t of tasks) {
      if (pairs.length >= k) break;
      const key = shortTask(t.task); if (usedTask.has(key)) continue;
      // 這個答案不能同時是其他已選題目的正確答案（避免一張答案卡配兩個題目都對）
      const ok = shuffle(uniq(t.correct)).find(c => !usedAns.has(plain(c)) && !pairs.some(p => p.correctSet.has(plain(c))));
      if (!ok) continue;
      const cs = new Set(uniq(t.correct).map(plain));
      if ([...usedAns].some(a => cs.has(a))) continue;
      pairs.push({ q: shortTask(t.task), full: t.task, a: ok, correctSet: cs });
      usedAns.add(plain(ok)); usedTask.add(key);
    }
    return pairs;
  }
  function maxPairs(bank) { return pickPairs(bank, 99).length; }

  // 連連看：每回合 per 組配對，總共 rounds 回合
  function matchRounds(bank, rounds, per) {
    const out = [];
    for (let r = 0; r < rounds; r++) { const p = pickPairs(bank, per); if (p.length < 2) break; out.push(p); }
    return out;
  }

  // ---------- 排序 ----------
  const SEQ_KEY = /排序|順序|依序|先後|排列|步驟|流程|由小到大|由大到小|從小到大|從大到小|由少到多|由多到少|由早到晚|先到後|由低到高|由高到低/;
  function seqQuestions(bank, n) {
    const tasks = cleanTasks(bank), cands = [];
    tasks.forEach(t => {
      const c = uniq(t.correct);
      if (c.length < 3) return;
      const allNum = c.every(isNum);
      const desc = /由大到小|從大到小|由多到少|由高到低/.test(t.task);
      if (SEQ_KEY.test(t.task)) cands.push({ tag: '排排看', text: t.task, items: c, numeric: allNum && /小|大|多|少|高|低/.test(t.task), desc });
      else if (allNum) cands.push({ tag: shortTask(t.task), text: '🔢 由小到大排排看！', items: c, numeric: true, desc: false });
    });
    // 題目都只有 1 個答案、而且答案是數字（例如九九乘法）→ 把幾題合在一起「依答案由小到大」排
    const singles = tasks.filter(t => uniq(t.correct).length === 1 && isNum(t.correct[0]));
    const out = [];
    if (!cands.length && singles.length >= 3) {
      for (let k = 0; k < n; k++) {
        const pick = []; const seen = new Set();
        for (const t of shuffle(singles)) { const v = num(t.correct[0]); if (seen.has(v)) continue; seen.add(v); pick.push(t); if (pick.length >= 4) break; }
        if (pick.length < 3) break;
        const sorted = pick.slice().sort((a, b) => num(a.correct[0]) - num(b.correct[0]));
        out.push({ tag: '依答案大小', text: '🔢 依照「答案」由小到大排排看！', order: sorted.map(t => t.task.replace(/\s*=\s*\?$/, '')) });
      }
      return out;
    }
    if (!cands.length) return [];
    let bag = [];
    for (let k = 0; k < n; k++) {
      if (!bag.length) bag = shuffle(cands);
      const c = bag.pop();
      let items = c.items.slice();
      if (items.length > 5) {   // 太多就隨機挑 5 個（保留原本先後）
        const keep = new Set(shuffle(items.map((_, i) => i)).slice(0, 5));
        items = items.filter((_, i) => keep.has(i));
      }
      if (c.numeric) items.sort((a, b) => c.desc ? num(b) - num(a) : num(a) - num(b));
      out.push({ tag: c.tag, text: c.text, order: items });
    }
    return out;
  }

  // ---------- 填空：1 個正確 ＋ 最多 3 個錯誤；題目裡的 ＿＿ / ( ) / □ 就是空格 ----------
  const BLANK = /_{2,}|＿+|（\s*）|\(\s*\)|□|【\s*】/;
  function fillQuestions(bank, n) {
    const tasks = nonSeq(bank, 1);
    if (!tasks.length) return [];
    let pool = [];
    tasks.forEach((t, ti) => uniq(t.correct).forEach(c => pool.push({ ti, c })));
    const out = []; let bag = shuffle(pool), lastTi = -1;
    while (out.length < n && pool.length) {
      if (!bag.length) bag = shuffle(pool);
      let k = bag.findIndex(e => e.ti !== lastTi); if (k < 0) k = 0;
      const e = bag.splice(k, 1)[0], t = tasks[e.ti];
      const corr = new Set(uniq(t.correct));
      let wrong = uniq(t.wrong).filter(w => !corr.has(w));
      if (!wrong.length) wrong = shuffle(uniq(tasks.flatMap(x => x.wrong || []))).filter(w => !corr.has(w)).slice(0, 3);
      const m = t.task.match(BLANK);
      out.push(m ? { before: t.task.slice(0, m.index), after: t.task.slice(m.index + m[0].length), correct: e.c, wrong: shuffle(wrong).slice(0, 3), full: t.task }
                 : { lead: t.task, before: '答案是', after: '', correct: e.c, wrong: shuffle(wrong).slice(0, 3), full: t.task });
      lastTi = e.ti;
    }
    return out;
  }

  function bankFor(kind, pasteText) {
    if (kind === 'times') return timesBank();
    if (kind === 'paste') return parsePaste(pasteText);
    return PRIME;
  }

  return { PRIME, parsePaste, bankFor, pickPairs, maxPairs, matchRounds, seqQuestions, fillQuestions, shortTask, shuffle, plain };
})();
