/* wiki.coderli.com/tools/ — Interactive CS & Algorithm Visualizers (100% client-side, deterministic C++11) */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  /* ===================== TAB SWITCHING ===================== */
  function switchTab(tab, skipUrl) {
    document.querySelectorAll(".wt-tab").forEach((b) => {
      const on = b.dataset.wtTab === tab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".wt-panel").forEach((p) => {
      const on = p.id === `wt-panel-${tab}`;
      p.classList.toggle("active", on);
      p.hidden = !on;
    });
    if (!skipUrl) {
      const u = new URL(window.location.href);
      u.searchParams.set("tab", tab);
      window.history.replaceState(null, "", u.pathname + u.search);
    }
  }

  /* ===================== TOOL 1: RADIX & TWO'S COMPLEMENT ===================== */
  function groupBitsHtml(bitStr, markSign, clsOne) {
    let html = '<div class="wt-bit-strip wt-mono">';
    for (let i = 0; i < bitStr.length; i++) {
      if (i > 0 && i % 4 === 0) html += '<span class="wt-bit-gap"></span>';
      const ch = bitStr[i];
      let cls = "";
      if (markSign && i === 0) cls = " is-sign";
      else if (ch === "1") cls = clsOne || " is-one";
      html += `<span class="wt-bit-cell${cls}">${ch}</span>`;
    }
    html += "</div>";
    return html;
  }

  function renderRadix() {
    const raw = ($("rx-input").value || "").trim().replace(/\s+/g, "");
    const base = Number($("rx-base").value);
    const bits = Number($("rx-bits").value);
    const errEl = $("rx-error");
    errEl.hidden = true;

    const patterns = { 2: /^[+-]?[01]+$/, 8: /^[+-]?[0-7]+$/, 10: /^[+-]?\d+$/, 16: /^[+-]?[0-9a-fA-F]+$/ };
    if (!raw || !patterns[base].test(raw)) {
      errEl.textContent = `输入「${raw || "空"}」不是合法的 ${base} 进制整数，请检查字符范围。`;
      errEl.hidden = false;
      return;
    }

    const n = parseInt(raw, base);
    if (!Number.isSafeInteger(n) || Math.abs(n) > 1e12) {
      errEl.textContent = "数值超出安全展示范围（支持 ±10¹² 内整数）。";
      errEl.hidden = false;
      return;
    }

    const sign = n < 0 ? "-" : "";
    const absN = Math.abs(n);
    $("rx-results").innerHTML = `
      <div class="wt-kpi"><div class="wt-kpi-k">十进制 (Dec)</div><div class="wt-kpi-v wt-mono">${n}</div></div>
      <div class="wt-kpi"><div class="wt-kpi-k">二进制 (Bin)</div><div class="wt-kpi-v wt-mono">${sign}${absN.toString(2)}</div></div>
      <div class="wt-kpi"><div class="wt-kpi-k">八进制 (Oct)</div><div class="wt-kpi-v wt-mono">${sign}${absN.toString(8)}</div></div>
      <div class="wt-kpi"><div class="wt-kpi-k">十六进制 (Hex)</div><div class="wt-kpi-v wt-mono">${sign}0x${absN.toString(16).toUpperCase()}</div></div>
    `;

    // Division-by-2 step breakdown
    const steps = [];
    let cur = absN;
    if (cur === 0) {
      steps.push({ q: 0, nq: 0, r: 0 });
    } else {
      while (cur > 0 && steps.length < 32) {
        steps.push({ q: cur, nq: Math.floor(cur / 2), r: cur % 2 });
        cur = Math.floor(cur / 2);
      }
    }
    $("rx-steps").innerHTML =
      steps
        .map(
          (s, i) => `<div class="wt-step-line wt-mono">
          <span>第 ${i + 1} 步：<strong>${s.q}</strong> ÷ 2 = <strong>${s.nq}</strong></span>
          <span class="wt-rem-pill${s.r === 0 ? " is-zero" : ""}">余 ${s.r}</span>
        </div>`
        )
        .join("") +
      `<div style="margin-top:6px;font-size:12.5px;color:#2563eb;font-weight:700;">↑ 从下往上倒序读余数：${absN.toString(2)}₂${n < 0 ? "（原数为负，取补码见右侧）" : ""}</div>`;

    // Sign-Magnitude / One's / Two's Complement
    const minVal = -(1 << (bits - 1));
    const maxVal = (1 << (bits - 1)) - 1;
    const compBox = $("rx-comp");
    if (n < minVal || n > maxVal) {
      compBox.innerHTML = `<div class="wt-alert" style="margin-top:0;">
        数值 <strong>${n}</strong> 超出 <strong>${bits} 位有符号整数</strong> 范围（${minVal} ~ ${maxVal}）。请切换为 16 位或输入范围内整数。
      </div>`;
      return;
    }

    const mask = (1 << bits) - 1;
    const twos = ((n & mask) >>> 0).toString(2).padStart(bits, "0");

    if (n >= 0) {
      compBox.innerHTML = `
        <div class="wt-comp-row">
          <div class="wt-comp-lbl"><span>原码 = 反码 = 补码（正数三码完全相同！）</span><span class="wt-mono">0x${parseInt(twos, 2).toString(16).toUpperCase().padStart(bits / 4, "0")}</span></div>
          ${groupBitsHtml(twos, true, " is-one")}
        </div>
        <div class="wt-note-box" style="margin-top:4px;font-size:12.5px;">
          最高位（红色）为符号位 <strong>0</strong> 表示非负数，其余 ${bits - 1} 位直接存储数值二进制。
        </div>
      `;
    } else if (n === minVal) {
      compBox.innerHTML = `
        <div class="wt-comp-row">
          <div class="wt-comp-lbl"><span>补码（${bits} 位最小负数特例，无对应原码/反码）</span><span class="wt-mono">0x${parseInt(twos, 2).toString(16).toUpperCase().padStart(bits / 4, "0")}</span></div>
          ${groupBitsHtml(twos, true, " is-res")}
        </div>
        <div class="wt-note-box" style="margin-top:4px;font-size:12.5px;">
          GESP 高频考点：${bits} 位有符号数中，<code>${twos}</code> 人为规定表示 <strong>${minVal}</strong>，因此负数比正数多 1 个！
        </div>
      `;
    } else {
      const mag = Math.abs(n).toString(2).padStart(bits - 1, "0");
      const signMag = "1" + mag;
      const ones = "1" + mag.replace(/[01]/g, (c) => (c === "0" ? "1" : "0"));
      compBox.innerHTML = `
        <div class="wt-comp-row">
          <div class="wt-comp-lbl"><span>① 原码（符号位 1 + 绝对值二进制）</span></div>
          ${groupBitsHtml(signMag, true, " is-one")}
        </div>
        <div class="wt-comp-row">
          <div class="wt-comp-lbl"><span>② 反码（符号位不变，其余各位按位取反）</span></div>
          ${groupBitsHtml(ones, true, " is-one")}
        </div>
        <div class="wt-comp-row">
          <div class="wt-comp-lbl"><span>③ 补码（反码 + 1，计算机实际存储）</span><span class="wt-mono">0x${parseInt(twos, 2).toString(16).toUpperCase().padStart(bits / 4, "0")}</span></div>
          ${groupBitsHtml(twos, true, " is-res")}
        </div>
      `;
    }
  }

  /* ===================== TOOL 2: C++ BITWISE VISUALIZER ===================== */
  function toSignedBits(val, bits) {
    const mask = (1 << bits) - 1;
    return ((val & mask) >>> 0).toString(2).padStart(bits, "0");
  }

  function renderBitwise() {
    const a = parseInt($("bt-a").value, 10) || 0;
    const b = parseInt($("bt-b").value, 10) || 0;
    const op = $("bt-op").value;
    const bits = Number($("bt-bits").value);

    const bWrap = $("bt-b-wrap");
    const bLbl = $("bt-b-label");
    if (op === "~") {
      bWrap.hidden = true;
    } else if (op === "<<" || op === ">>") {
      bWrap.hidden = false;
      bLbl.textContent = "移位数 k";
    } else {
      bWrap.hidden = false;
      bLbl.textContent = "整数 B";
    }

    let res = 0;
    let exprStr = "";
    let rule = "";
    if (op === "&") {
      res = a & b;
      exprStr = `${a} & ${b} = ${res}`;
      rule = "按位与（&）：只有两位<strong>同时为 1</strong> 结果才为 1，否则为 0。常用于判奇偶（n & 1）、清零末位（n & (n - 1)）。";
    } else if (op === "|") {
      res = a | b;
      exprStr = `${a} | ${b} = ${res}`;
      rule = "按位或（|）：只要两位中<strong>至少有一个 1</strong> 结果就为 1。常用于把指定二进制位置为 1。";
    } else if (op === "^") {
      res = a ^ b;
      exprStr = `${a} ^ ${b} = ${res}`;
      rule = "按位异或（^）：两位<strong>不同为 1、相同为 0</strong>。满足交换律与结合律，且 a ^ a = 0、a ^ 0 = a。";
    } else if (op === "~") {
      res = ~a;
      exprStr = `~(${a}) = ${res}`;
      rule = "按位取反（~）：把补码的每一位 0 变 1、1 变 0。对任意有符号整数恒有公式：<strong>~x = -(x + 1)</strong>！";
    } else if (op === "<<") {
      const k = Math.max(0, Math.min(31, b));
      res = a << k;
      exprStr = `${a} << ${k} = ${res}`;
      rule = `左移（<<）：所有二进制位向左移动 ${k} 位，低位补 0。在不溢出时等价于乘以 2^${k}（即 ×${1 << Math.min(k, 20)}）。`;
    } else {
      const k = Math.max(0, Math.min(31, b));
      res = a >> k;
      exprStr = `${a} >> ${k} = ${res}`;
      rule = `算术右移（>>）：所有二进制位向右移动 ${k} 位，正数高位补 0、负数高位补符号位 1，等价于向下取整除以 2^${k}。`;
    }

    const mask = (1 << bits) - 1;
    const resHex = "0x" + (((res & mask) >>> 0).toString(16).toUpperCase().padStart(bits / 4, "0"));
    $("bt-expr-banner").innerHTML = `${esc(exprStr)} &nbsp;·&nbsp; 十六进制(${bits}位)：${resHex}`;

    const aBits = toSignedBits(a, bits);
    const bBits = toSignedBits(b, bits);
    const rBits = toSignedBits(res, bits);

    let head = `<tr><th></th>`;
    for (let i = bits - 1; i >= 0; i--) head += `<th class="wt-mono">${i}</th>`;
    head += `</tr>`;

    const rowHtml = (lbl, bitStr, cellCls, trCls) => {
      let s = `<tr class="${trCls || ""}"><td class="row-lbl wt-mono">${esc(lbl)}</td>`;
      for (let i = 0; i < bitStr.length; i++) {
        const ch = bitStr[i];
        const cls = ch === "1" ? cellCls : "";
        s += `<td><span class="wt-bit-cell wt-mono${cls}">${ch}</span></td>`;
      }
      return s + "</tr>";
    };

    let body = rowHtml(`A = ${a}`, aBits, " is-one");
    if (op === "&" || op === "|" || op === "^") {
      body += rowHtml(`B = ${b}`, bBits, " is-one");
    }
    body += rowHtml(`结果 = ${res}`, rBits, " is-res", "res-row");

    $("bt-grid-wrap").innerHTML = `<table class="wt-bit-table"><thead>${head}</thead><tbody>${body}</tbody></table>`;
    $("bt-rule-note").innerHTML = rule;
  }

  /* ===================== TOOL 3: SORTING & BINARY SEARCH SANDBOX ===================== */
  const ALGO_CODES = {
    bubble: [
      "// 冒泡排序：相邻比较，大的往右冒",
      "for (int i = 0; i < n - 1; i++) {",
      "  for (int j = 0; j < n - 1 - i; j++) {",
      "    if (a[j] > a[j + 1]) { // 前大后小",
      "      swap(a[j], a[j + 1]);",
      "    }",
      "  } // 每轮末尾固定 1 个最大值",
      "}",
    ],
    selection: [
      "// 选择排序：每轮挑最小值放前方",
      "for (int i = 0; i < n - 1; i++) {",
      "  int minIdx = i; // 假设当前最小",
      "  for (int j = i + 1; j < n; j++) {",
      "    if (a[j] < a[minIdx]) minIdx = j;",
      "  }",
      "  if (minIdx != i) swap(a[i], a[minIdx]);",
      "}",
    ],
    insertion: [
      "// 插入排序：把牌插进左侧有序区",
      "for (int i = 1; i < n; i++) {",
      "  int key = a[i], j = i - 1; // 待插值",
      "  while (j >= 0 && a[j] > key) {",
      "    a[j + 1] = a[j]; j--; // 右移腾位",
      "  }",
      "  a[j + 1] = key; // 插入正确位置",
      "}",
    ],
    merge: [
      "// 归并排序：对半拆分再双指针合并",
      "void mergeSort(int l, int r) {",
      "  if (l >= r) return; // 单元素有序",
      "  int mid = l + (r - l) / 2;",
      "  mergeSort(l, mid); mergeSort(mid+1, r);",
      "  // 双指针合并 [l..mid] 与 [mid+1..r]",
      "  mergeTwoHalves(l, mid, r);",
      "}",
    ],
    quick: [
      "// 快速排序：基准左边小、右边大",
      "int partition(int l, int r) {",
      "  int pivot = a[r], i = l - 1; // 基准",
      "  for (int j = l; j < r; j++) {",
      "    if (a[j] <= pivot) swap(a[++i], a[j]);",
      "  }",
      "  swap(a[i + 1], a[r]); // 基准归位",
      "  return i + 1;",
      "}",
    ],
    bsearch: [
      "// 二分查找：数组必须先升序排列",
      "int l = 0, r = n - 1;",
      "while (l <= r) {",
      "  int mid = l + (r - l) / 2; // 防溢出",
      "  if (a[mid] == target) return mid;",
      "  else if (a[mid] < target) l = mid + 1;",
      "  else r = mid - 1;",
      "}",
      "return -1; // 未找到",
    ],
  };

  let algoFrames = [];
  let algoPos = 0;
  let algoTimer = null;

  function parseAlgoArray() {
    const raw = ($("al-arr").value || "").trim();
    const nums = raw
      .split(/[\s,，;；]+/)
      .map((x) => parseInt(x, 10))
      .filter((x) => !Number.isNaN(x));
    const arr = nums.length >= 2 ? nums.slice(0, 14) : [38, 19, 54, 12, 46, 27, 8, 63];
    return arr;
  }

  function buildAlgoFrames() {
    const algo = $("al-algo").value;
    const orig = parseAlgoArray();
    const a = orig.slice();
    const n = a.length;
    const frames = [];
    let cmp = 0;
    let swp = 0;

    const push = (opts) => {
      frames.push({
        a: a.slice(),
        cmp: opts.cmp || [],
        swp: opts.swp || [],
        done: opts.done ? opts.done.slice() : [],
        dim: opts.dim || [],
        ptrs: opts.ptrs || {},
        line: opts.line || 0,
        msg: opts.msg || "",
        cmpCnt: cmp,
        swpCnt: swp,
      });
    };

    if (algo === "bubble") {
      const done = [];
      push({ line: 1, msg: `初始数组共 ${n} 个元素，准备开始冒泡排序。` });
      for (let i = 0; i < n - 1; i++) {
        for (let j = 0; j < n - 1 - i; j++) {
          cmp++;
          push({ cmp: [j, j + 1], done, ptrs: { [j]: "j", [j + 1]: "j+1" }, line: 3, msg: `比较 a[${j}]=${a[j]} 与 a[${j + 1}]=${a[j + 1]}` });
          if (a[j] > a[j + 1]) {
            swp++;
            [a[j], a[j + 1]] = [a[j + 1], a[j]];
            push({ swp: [j, j + 1], done, ptrs: { [j]: "换", [j + 1]: "换" }, line: 4, msg: `a[${j}] > a[${j + 1}]，交换后变为 [${a[j]}, ${a[j + 1]}]` });
          }
        }
        done.push(n - 1 - i);
        push({ done, line: 6, msg: `第 ${i + 1} 轮结束，最大值 ${a[n - 1 - i]} 已固定到下标 ${n - 1 - i}` });
      }
      done.push(0);
      push({ done, line: 7, msg: `冒泡排序完成！共比较 ${cmp} 次、交换 ${swp} 次。` });
    } else if (algo === "selection") {
      const done = [];
      push({ line: 1, msg: `初始数组共 ${n} 个元素，准备开始选择排序。` });
      for (let i = 0; i < n - 1; i++) {
        let minIdx = i;
        push({ swp: [minIdx], done, ptrs: { [i]: "min" }, line: 2, msg: `第 ${i + 1} 轮：先假设最小值在下标 ${i}（值 ${a[i]}）` });
        for (let j = i + 1; j < n; j++) {
          cmp++;
          push({ cmp: [j], swp: [minIdx], done, ptrs: { [minIdx]: "min", [j]: "j" }, line: 4, msg: `比较 a[${j}]=${a[j]} 与当前最小 a[${minIdx}]=${a[minIdx]}` });
          if (a[j] < a[minIdx]) {
            minIdx = j;
            push({ swp: [minIdx], done, ptrs: { [minIdx]: "新min" }, line: 4, msg: `发现更小值 ${a[minIdx]}，更新 minIdx = ${minIdx}` });
          }
        }
        if (minIdx !== i) {
          swp++;
          [a[i], a[minIdx]] = [a[minIdx], a[i]];
          push({ swp: [i, minIdx], done, line: 6, msg: `将最小值 ${a[i]} 交换到下标 ${i}` });
        }
        done.push(i);
      }
      done.push(n - 1);
      push({ done, line: 7, msg: `选择排序完成！共比较 ${cmp} 次、交换 ${swp} 次。` });
    } else if (algo === "insertion") {
      const done = [0];
      push({ done, line: 1, msg: `下标 0 视为已排序，准备从下标 1 开始插入排序。` });
      for (let i = 1; i < n; i++) {
        const key = a[i];
        let j = i - 1;
        push({ swp: [i], done, ptrs: { [i]: "key" }, line: 2, msg: `取出待插入元素 key = a[${i}] = ${key}` });
        while (j >= 0 && a[j] > key) {
          cmp++;
          swp++;
          push({ cmp: [j, j + 1], done, ptrs: { [j]: "j" }, line: 3, msg: `a[${j}]=${a[j]} > key(${key})，将其右移一位` });
          a[j + 1] = a[j];
          j--;
          push({ swp: [j + 1, j + 2], done, line: 4, msg: `完成右移，继续向左寻找 ${key} 的位置` });
        }
        if (j >= 0) cmp++;
        a[j + 1] = key;
        done.push(i);
        push({ swp: [j + 1], done, line: 6, msg: `将 key=${key} 插入下标 ${j + 1}，前 ${i + 1} 个元素已有序` });
      }
      push({ done: [...Array(n).keys()], line: 7, msg: `插入排序完成！共比较 ${cmp} 次、移动 ${swp} 次。` });
    } else if (algo === "merge") {
      push({ line: 1, msg: `准备对 ${n} 个元素进行归并排序（先拆分再有序合并）。` });
      function msort(l, r) {
        if (l >= r) return;
        const mid = Math.floor((l + r) / 2);
        msort(l, mid);
        msort(mid + 1, r);
        const left = a.slice(l, mid + 1);
        const right = a.slice(mid + 1, r + 1);
        let i = 0, j = 0, k = l;
        push({ cmp: [l, r], ptrs: { [l]: "L", [mid]: "M", [r]: "R" }, line: 6, msg: `合并有序段 [${l}..${mid}] 与 [${mid + 1}..${r}]` });
        while (i < left.length && j < right.length) {
          cmp++;
          if (left[i] <= right[j]) {
            a[k] = left[i++];
          } else {
            a[k] = right[j++];
          }
          swp++;
          push({ swp: [k], ptrs: { [l]: "L", [r]: "R" }, line: 6, msg: `回填最小值 ${a[k]} 到下标 ${k}` });
          k++;
        }
        while (i < left.length) {
          a[k] = left[i++];
          swp++;
          push({ swp: [k], line: 6, msg: `复制左半剩余元素 ${a[k]} 到下标 ${k}` });
          k++;
        }
        while (j < right.length) {
          a[k] = right[j++];
          swp++;
          push({ swp: [k], line: 6, msg: `复制右半剩余元素 ${a[k]} 到下标 ${k}` });
          k++;
        }
      }
      msort(0, n - 1);
      push({ done: [...Array(n).keys()], line: 7, msg: `归并排序完成！共比较 ${cmp} 次、回填 ${swp} 次。` });
    } else if (algo === "quick") {
      const done = [];
      push({ line: 1, msg: `准备对 ${n} 个元素进行快速排序。` });
      function qsort(l, r) {
        if (l > r) return;
        if (l === r) {
          done.push(l);
          return;
        }
        const pivot = a[r];
        let i = l - 1;
        push({ swp: [r], done, ptrs: { [r]: "pivot" }, line: 2, msg: `区间 [${l}..${r}] 选取最右端基准 pivot = ${pivot}` });
        for (let j = l; j < r; j++) {
          cmp++;
          push({ cmp: [j], swp: [r], done, ptrs: { [j]: "j", [r]: "pivot" }, line: 4, msg: `比较 a[${j}]=${a[j]} 与基准 ${pivot}` });
          if (a[j] <= pivot) {
            i++;
            if (i !== j) {
              swp++;
              [a[i], a[j]] = [a[j], a[i]];
              push({ swp: [i, j], done, ptrs: { [i]: "i", [j]: "j", [r]: "pivot" }, line: 4, msg: `a[${j}] <= ${pivot}，交换下标 ${i} 与 ${j}` });
            }
          }
        }
        swp++;
        [a[i + 1], a[r]] = [a[r], a[i + 1]];
        done.push(i + 1);
        push({ swp: [i + 1], done, ptrs: { [i + 1]: "归位" }, line: 6, msg: `基准 ${pivot} 归位到最终下标 ${i + 1}` });
        qsort(l, i);
        qsort(i + 2, r);
      }
      qsort(0, n - 1);
      push({ done: [...Array(n).keys()], line: 8, msg: `快速排序完成！共比较 ${cmp} 次、交换 ${swp} 次。` });
    } else if (algo === "bsearch") {
      a.sort((x, y) => x - y);
      const target = parseInt($("al-target").value, 10);
      let l = 0, r = n - 1;
      push({ ptrs: { [l]: "L", [r]: "R" }, line: 1, msg: `二分前提：数组已自动按升序排列，准备查找目标值 ${target}。` });
      let found = -1;
      while (l <= r) {
        const mid = Math.floor(l + (r - l) / 2);
        cmp++;
        const dim = [];
        for (let k = 0; k < n; k++) if (k < l || k > r) dim.push(k);
        const ptrs = { [l]: l === mid ? "L/M" : "L", [r]: r === mid ? "M/R" : "R" };
        if (l !== mid && r !== mid) ptrs[mid] = "mid";
        if (l === r) ptrs[l] = "L/M/R";
        push({ cmp: [mid], dim, ptrs, line: 3, msg: `计算中点 mid = ${mid}，检查 a[${mid}] = ${a[mid]} 与目标 ${target}` });
        if (a[mid] === target) {
          found = mid;
          push({ done: [mid], dim, ptrs: { [mid]: "命中!" }, line: 4, msg: `🎉 命中成功！a[${mid}] == ${target}，仅比较了 ${cmp} 次！` });
          break;
        } else if (a[mid] < target) {
          push({ cmp: [mid], dim, ptrs, line: 5, msg: `a[${mid}]=${a[mid]} < ${target}，左半全太小，缩小区间至 [${mid + 1}..${r}]` });
          l = mid + 1;
        } else {
          push({ cmp: [mid], dim, ptrs, line: 6, msg: `a[${mid}]=${a[mid]} > ${target}，右半全太大，缩小区间至 [${l}..${mid - 1}]` });
          r = mid - 1;
        }
      }
      if (found === -1) {
        push({ dim: [...Array(n).keys()], line: 8, msg: `搜索区间为空（l > r），数组中不存在目标值 ${target}，返回 -1。` });
      }
    }

    algoFrames = frames;
    algoPos = 0;
    renderAlgoFrame();
  }

  function renderAlgoFrame() {
    const algo = $("al-algo").value;
    const f = algoFrames[algoPos];
    if (!f) return;
    $("al-step-counter").textContent = `第 ${algoPos + 1} / ${algoFrames.length} 步`;
    const maxV = Math.max(...f.a.map((v) => Math.abs(v)), 1);
    const cmpSet = new Set(f.cmp);
    const swpSet = new Set(f.swp);
    const doneSet = new Set(f.done);
    const dimSet = new Set(f.dim);

    $("al-bars").innerHTML = f.a
      .map((val, i) => {
        const h = Math.max(18, Math.round((Math.abs(val) / maxV) * 145));
        let cls = "";
        if (doneSet.has(i)) cls = " is-done";
        else if (swpSet.has(i)) cls = " is-swp";
        else if (cmpSet.has(i)) cls = " is-cmp";
        else if (dimSet.has(i)) cls = " is-dim";
        return `<div class="wt-bar-col">
          <div class="wt-bar-ptr wt-mono">${esc(f.ptrs[i] || "")}</div>
          <div class="wt-bar-val wt-mono">${val}</div>
          <div class="wt-bar-rect${cls}" style="height:${h}px"></div>
          <div class="wt-bar-idx wt-mono">[${i}]</div>
        </div>`;
      })
      .join("");

    $("al-narration").textContent = f.msg;
    $("al-stats").textContent = `累计比较：${f.cmpCnt} 次 · 累计交换/移动：${f.swpCnt} 次`;

    const lines = ALGO_CODES[algo] || [];
    $("al-code").innerHTML = lines
      .map((ln, i) => {
        const cmIdx = ln.indexOf("//");
        const formatted =
          cmIdx >= 0
            ? esc(ln.slice(0, cmIdx)) + `<span class="wt-cm">${esc(ln.slice(cmIdx))}</span>`
            : esc(ln);
        return `<span class="wt-code-line${i === f.line ? " is-active" : ""}"><span class="wt-ln">${i + 1}</span>${formatted}</span>`;
      })
      .join("");
  }

  function stopAlgoPlay() {
    if (algoTimer) {
      clearInterval(algoTimer);
      algoTimer = null;
    }
    $("al-play").textContent = "▶ 播放动画";
  }

  function toggleAlgoPlay() {
    if (algoTimer) {
      stopAlgoPlay();
      return;
    }
    if (algoPos >= algoFrames.length - 1) algoPos = 0;
    $("al-play").textContent = "⏸ 暂停";
    const spd = Number($("al-speed").value) || 3;
    const ms = [950, 620, 380, 210, 100][spd - 1] || 380;
    algoTimer = setInterval(() => {
      if (algoPos < algoFrames.length - 1) {
        algoPos++;
        renderAlgoFrame();
      } else {
        stopAlgoPlay();
      }
    }, ms);
  }

  /* ===================== TOOL 4: COMPLEXITY & MEMORY GUARD ===================== */
  function fmtOps(v) {
    if (!Number.isFinite(v) || v > 1e18) return "> 10¹⁸（天文数字）";
    if (v >= 1e11) {
      const exp = Math.floor(Math.log10(v));
      const mant = (v / Math.pow(10, exp)).toFixed(2);
      const sup = String(exp).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
      return `${mant} × 10${sup}`;
    }
    if (v >= 1e8) return (v / 1e8).toFixed(2) + " × 10⁸";
    if (v >= 1e4) return Math.round(v).toLocaleString("en-US");
    return String(Math.round(v));
  }

  function renderComplexity() {
    const n = Math.max(1, Number($("cx-n").value) || 1);
    const tl = Number($("cx-tl").value) || 1;
    const budget = tl * 1e8;

    const rows = [
      { name: "O(1)", ops: 1, algos: "公式直接算、前缀和单次查询、哈希表平均查询" },
      { name: "O(log N)", ops: Math.max(1, Math.log2(n)), algos: "二分查找、快速幂、欧几里得 GCD、ST表查询" },
      { name: "O(√N)", ops: Math.sqrt(n), algos: "试除法判质数、分解质因数、整除分块" },
      { name: "O(N)", ops: n, algos: "线性扫描、双指针、单调栈/队列、线性 DP" },
      { name: "O(N log N)", ops: n * Math.max(1, Math.log2(n)), algos: "sort() 排序、归并排序、二分答案、Dijkstra、树状数组" },
      { name: "O(N²)", ops: n * n, algos: "冒泡/插入排序、二维区间 DP、朴素 Floyd 两层" },
      { name: "O(N³)", ops: n * n * n, algos: "Floyd 全源最短路、区间 DP (N≤500)、矩阵乘法" },
      { name: "O(2ⁿ)", ops: n > 60 ? Infinity : Math.pow(2, n), algos: "DFS 子集枚举、状态压缩 DP（通常要求 N≤20）" },
    ];

    $("cx-tbody").innerHTML = rows
      .map((r) => {
        let badge = '<span class="wt-badge ok">✅ 稳过</span>';
        if (r.ops > budget * 3) badge = '<span class="wt-badge bad">❌ 必 TLE（超时）</span>';
        else if (r.ops > budget * 0.4) badge = '<span class="wt-badge warn">⚠️ 临界（看常数）</span>';
        return `<tr>
          <td class="wt-mono"><strong>${r.name}</strong></td>
          <td class="num wt-mono">${fmtOps(r.ops)}</td>
          <td>${badge}</td>
          <td>${esc(r.algos)}</td>
        </tr>`;
      })
      .join("");
  }

  function renderMemory() {
    const bytesPerElem = Number($("mem-type").value) || 4;
    const d1 = Math.max(1, Number($("mem-d1").value) || 1);
    const d2 = Math.max(1, Number($("mem-d2").value) || 1);
    const totalElems = d1 * d2;
    const totalBytes = totalElems * bytesPerElem;
    const mb = totalBytes / (1024 * 1024);

    let verdict = { txt: "✅ 128MB 安全", cls: "wt-ok" };
    if (mb > 256) verdict = { txt: "❌ 超过 256MB（必 MLE）", cls: "wt-bad" };
    else if (mb > 110) verdict = { txt: "⚠️ 逼近 128MB 上限", cls: "wt-warn" };

    const intSafe =
      totalElems > 2147483647
        ? '<span class="wt-bad">超过 INT_MAX</span>'
        : '<span class="wt-ok">int 下标安全</span>';

    $("mem-result").innerHTML = `
      <div class="wt-kpi"><div class="wt-kpi-k">总元素个数</div><div class="wt-kpi-v wt-mono">${totalElems.toLocaleString("en-US")}</div></div>
      <div class="wt-kpi"><div class="wt-kpi-k">数组占用内存</div><div class="wt-kpi-v wt-mono ${verdict.cls}">${mb >= 0.01 ? mb.toFixed(2) + " MB" : (totalBytes / 1024).toFixed(1) + " KB"}</div></div>
      <div class="wt-kpi"><div class="wt-kpi-k">MLE 空间判定</div><div class="wt-kpi-v ${verdict.cls}" style="font-size:14px;">${verdict.txt}</div></div>
      <div class="wt-kpi"><div class="wt-kpi-k">下标范围检查</div><div class="wt-kpi-v" style="font-size:14px;">${intSafe}</div></div>
    `;
  }

  /* ===================== TOOL 3: ASCII & CHAR ARITHMETIC ===================== */
  let selectedAsciiCode = 71; // 'G'

  function asciiCat(code) {
    if (code >= 48 && code <= 57) return { cls: "is-num", label: "数字字符 ('0'~'9')" };
    if (code >= 65 && code <= 90) return { cls: "is-up", label: "大写字母 ('A'~'Z')" };
    if (code >= 97 && code <= 122) return { cls: "is-lo", label: "小写字母 ('a'~'z')" };
    return { cls: "is-sym", label: code === 32 ? "空格字符 (' ')" : "标点 / 运算符号" };
  }

  function renderAsciiInspector(code) {
    selectedAsciiCode = code;
    const ch = String.fromCharCode(code);
    const dispCh = code === 32 ? "空格 (Space)" : `'${ch}'`;
    const hex = "0x" + code.toString(16).toUpperCase().padStart(2, "0");
    const bin = code.toString(2).padStart(8, "0");
    const cat = asciiCat(code);
    const k = Math.max(-25, Math.min(25, parseInt($("as-shift").value, 10) || 0));

    const ops = [
      { expr: `int('${code === 32 ? " " : ch}')`, res: `${code}`, desc: "字符强制转 ASCII 整数" },
      { expr: `char('${code === 32 ? " " : ch}' + 1)`, res: code < 126 ? `'${String.fromCharCode(code + 1)}' (${code + 1})` : "127 (DEL)", desc: "ASCII 码值加 1" },
    ];
    if (code >= 48 && code <= 57) {
      ops.push({ expr: `'${ch}' - '0'`, res: `${code - 48}（整数）`, desc: "数字字符转真实整数（必考！）" });
    } else if (code >= 65 && code <= 90) {
      const low = String.fromCharCode(code + 32);
      const rot = String.fromCharCode(((code - 65 + ((k % 26) + 26)) % 26) + 65);
      ops.push({ expr: `'${ch}' - 'A' + 'a'`, res: `'${low}' (${code + 32})`, desc: "大写转小写（+32）" });
      ops.push({ expr: `凯撒移位 (k=${k >= 0 ? "+" + k : k})`, res: `'${rot}' (${rot.charCodeAt(0)})`, desc: "(c - 'A' + k + 26) % 26 + 'A'" });
    } else if (code >= 97 && code <= 122) {
      const up = String.fromCharCode(code - 32);
      const rot = String.fromCharCode(((code - 97 + ((k % 26) + 26)) % 26) + 97);
      ops.push({ expr: `'${ch}' - 'a' + 'A'`, res: `'${up}' (${code - 32})`, desc: "小写转大写（-32）" });
      ops.push({ expr: `凯撒移位 (k=${k >= 0 ? "+" + k : k})`, res: `'${rot}' (${rot.charCodeAt(0)})`, desc: "(c - 'a' + k + 26) % 26 + 'a'" });
    }

    $("as-inspector").innerHTML = `
      <div class="wt-subcard-title" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
        <span>🔎 当前选中字符：<strong class="wt-mono">${esc(dispCh)}</strong> · ${cat.label}</span>
        <span class="wt-mono" style="color:#2563eb;">Dec: ${code} · Hex: ${hex} · Bin: ${bin}</span>
      </div>
      <div class="wt-as-ops">
        ${ops
          .map(
            (o) => `<div class="wt-as-op-card">
            <div class="wt-mono" style="font-weight:700;">${esc(o.expr)} <span style="color:#2563eb;">→ ${esc(o.res)}</span></div>
            <div style="font-size:11.5px;color:#64748b;margin-top:2px;">${esc(o.desc)}</div>
          </div>`
          )
          .join("")}
      </div>
    `;

    document.querySelectorAll(".wt-as-card").forEach((el) => el.classList.toggle("active", Number(el.dataset.acode) === code));
    document.querySelectorAll(".wt-as-cell").forEach((el) => el.classList.toggle("active", Number(el.dataset.acode) === code));
  }

  function renderAscii() {
    const raw = $("as-input").value || "";
    const chars = [...raw].filter((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) <= 126).slice(0, 16);
    const strip = $("as-cards");
    if (!chars.length) {
      strip.innerHTML = '<div class="wt-hint">请输入标准 ASCII 可见字符（英文字母、数字或常用符号）。</div>';
    } else {
      strip.innerHTML = chars
        .map((ch) => {
          const code = ch.charCodeAt(0);
          const disp = code === 32 ? "SP" : ch;
          const hex = "0x" + code.toString(16).toUpperCase().padStart(2, "0");
          const bin = code.toString(2).padStart(8, "0");
          return `<button type="button" class="wt-as-card${code === selectedAsciiCode ? " active" : ""}" data-acode="${code}">
            <div class="wt-as-ch wt-mono">${esc(disp)}</div>
            <div class="wt-as-dec wt-mono">${code}</div>
            <div class="wt-as-meta wt-mono">${hex}</div>
            <div class="wt-as-meta wt-mono">${bin}</div>
          </button>`;
        })
        .join("");
      strip.querySelectorAll(".wt-as-card").forEach((btn) => {
        btn.addEventListener("click", () => renderAsciiInspector(Number(btn.dataset.acode)));
      });
      if (!chars.some((c) => c.charCodeAt(0) === selectedAsciiCode)) {
        selectedAsciiCode = chars[0].charCodeAt(0);
      }
    }

    const tbl = $("as-table");
    if (!tbl.childElementCount) {
      let html = "";
      for (let code = 32; code <= 126; code++) {
        const cat = asciiCat(code);
        const disp = code === 32 ? "SP" : String.fromCharCode(code);
        html += `<button type="button" class="wt-as-cell ${cat.cls}" data-acode="${code}" title="ASCII ${code} (0x${code.toString(16).toUpperCase()})">
          <strong class="wt-mono">${esc(disp)}</strong>
          <span class="wt-mono">${code}</span>
        </button>`;
      }
      tbl.innerHTML = html;
      tbl.querySelectorAll(".wt-as-cell").forEach((btn) => {
        btn.addEventListener("click", () => renderAsciiInspector(Number(btn.dataset.acode)));
      });
    }
    renderAsciiInspector(selectedAsciiCode);
  }

  /* ===================== TOOL 6: MAZE BFS vs DFS VISUALIZER ===================== */
  const MZ_ROWS = 8;
  const MZ_COLS = 12;
  const MZ_START = [1, 1];
  const MZ_END = [6, 10];
  const MZ_PRESETS = {
    compare: [
      "0,4", "1,4", "2,4", "3,4", "4,4",
      "2,7", "3,7", "4,7", "5,7", "6,7",
      "5,2", "5,3", "5,4", "5,5",
      "1,9", "2,9", "3,9",
    ],
    spiral: [
      "0,3", "1,3", "2,3", "3,3", "4,3", "5,3",
      "2,5", "2,6", "2,7", "2,8", "2,9",
      "3,9", "4,9", "5,9", "6,9",
      "5,5", "5,6", "5,7",
      "4,5", "6,1", "6,2",
    ],
    open: [],
  };
  const MZ_CODES = {
    bfs: [
      "// BFS 广度优先：队列先进先出，按层扩散保证最短路",
      "queue<pair<int,int>> q;",
      "q.push({sx, sy}); vis[sx][sy] = 1;",
      "while (!q.empty()) {",
      "  auto cur = q.front(); q.pop(); // 队首出队",
      "  if (cur == end) break; // 首次到达即最短路径！",
      "  for (int d = 0; d < 4; d++) { // 扩展上下左右",
      "    if (valid(nx, ny) && !vis[nx][ny])",
      "      vis[nx][ny] = 1, q.push({nx, ny});",
      "  }",
      "}",
    ],
    dfs: [
      "// DFS 深度优先：栈/递归一条路走到底，碰壁再回溯",
      "stack<pair<int,int>> st;",
      "st.push({sx, sy}); vis[sx][sy] = 1;",
      "while (!st.empty()) {",
      "  auto cur = st.top(); st.pop(); // 栈顶弹出深入",
      "  if (cur == end) break; // 找到一条可行路径(未必最短)",
      "  for (int d = 0; d < 4; d++) { // 邻居压栈待探索",
      "    if (valid(nx, ny) && !vis[nx][ny])",
      "      vis[nx][ny] = 1, st.push({nx, ny});",
      "  }",
      "}",
    ],
  };

  let mzWalls = new Set(MZ_PRESETS.compare);
  let mzFrames = [];
  let mzPos = 0;
  let mzTimer = null;

  function mzKey(r, c) {
    return `${r},${c}`;
  }

  function stopMazePlay() {
    if (mzTimer) {
      clearInterval(mzTimer);
      mzTimer = null;
    }
    if ($("mz-play")) $("mz-play").textContent = "▶ 播放探索";
  }

  function buildMazeFrames() {
    const algo = $("mz-algo").value;
    const isBfs = algo === "bfs";
    const sKey = mzKey(MZ_START[0], MZ_START[1]);
    const eKey = mzKey(MZ_END[0], MZ_END[1]);
    const dirs = [
      [-1, 0], [0, 1], [1, 0], [0, -1],
    ];

    const visited = new Set([sKey]);
    const parent = Object.create(null);
    const frontier = [[MZ_START[0], MZ_START[1]]];
    const frames = [];

    const snap = (opts) => {
      frames.push({
        visited: new Set(visited),
        frontier: frontier.map((x) => x.slice()),
        cur: opts.cur || null,
        path: opts.path ? new Set(opts.path) : new Set(),
        line: opts.line || 0,
        msg: opts.msg || "",
        found: !!opts.found,
        pathLen: opts.pathLen || 0,
      });
    };

    snap({
      line: 2,
      msg: isBfs
        ? "BFS 初始化：起点 S(1,1) 入队，准备按步数一层层向外波纹扩散。"
        : "DFS 初始化：起点 S(1,1) 入栈，准备顺着一个方向一直深入再回溯。",
    });

    let found = false;
    while (frontier.length > 0) {
      const cur = isBfs ? frontier.shift() : frontier.pop();
      const ck = mzKey(cur[0], cur[1]);

      if (ck === eKey) {
        const path = [];
        let p = eKey;
        while (p) {
          path.push(p);
          p = parent[p];
        }
        found = true;
        snap({
          cur,
          path,
          line: 5,
          found: true,
          pathLen: path.length - 1,
          msg: isBfs
            ? `🎉 BFS 抵达终点 E！保证最短路：共 ${path.length - 1} 步（探索 ${visited.size} 格）。`
            : `🎯 DFS 找到通路：共 ${path.length - 1} 步（探索 ${visited.size} 格，首条路径未必最短）。`,
        });
        break;
      }

      const added = [];
      const iterDirs = isBfs ? dirs : dirs.slice().reverse();
      for (const [dr, dc] of iterDirs) {
        const nr = cur[0] + dr;
        const nc = cur[1] + dc;
        if (nr < 0 || nr >= MZ_ROWS || nc < 0 || nc >= MZ_COLS) continue;
        const nk = mzKey(nr, nc);
        if (mzWalls.has(nk) || visited.has(nk)) continue;
        visited.add(nk);
        parent[nk] = ck;
        frontier.push([nr, nc]);
        added.push(`(${nr},${nc})`);
      }

      snap({
        cur,
        line: added.length ? 8 : 4,
        msg: added.length
          ? `${isBfs ? "队首出队" : "栈顶弹出"} (${cur[0]},${cur[1]})，将新邻居 ${added.join("、")} 加入${isBfs ? "队列" : "栈"}。`
          : `${isBfs ? "队首出队" : "栈顶弹出"} (${cur[0]},${cur[1]})，四周已探索或遇墙，继续下一个节点。`,
      });
    }

    if (!found) {
      snap({
        line: 10,
        msg: `${isBfs ? "队列" : "栈"}已清空，起点 S 与终点 E 之间被障碍墙完全隔断，无法到达！`,
      });
    }

    mzFrames = frames;
    mzPos = 0;
    renderMazeFrame();
  }

  function renderMazeFrame() {
    const algo = $("mz-algo").value;
    const isBfs = algo === "bfs";
    const f = mzFrames[mzPos];
    if (!f) return;

    $("mz-step-counter").textContent = `第 ${mzPos + 1} / ${mzFrames.length} 步 · 点击空白/墙格可实时改图`;
    const frontierSet = new Set(f.frontier.map((x) => mzKey(x[0], x[1])));
    const curKey = f.cur ? mzKey(f.cur[0], f.cur[1]) : "";
    const sKey = mzKey(MZ_START[0], MZ_START[1]);
    const eKey = mzKey(MZ_END[0], MZ_END[1]);

    let html = "";
    for (let r = 0; r < MZ_ROWS; r++) {
      for (let c = 0; c < MZ_COLS; c++) {
        const k = mzKey(r, c);
        let cls = "";
        let txt = "";
        if (k === sKey) {
          cls = " is-start";
          txt = "S";
        } else if (k === eKey) {
          cls = " is-end";
          txt = "E";
        } else if (mzWalls.has(k)) {
          cls = " is-wall";
        } else if (f.path.has(k)) {
          cls = " is-path";
          txt = "●";
        } else if (k === curKey) {
          cls = " is-cur";
        } else if (frontierSet.has(k)) {
          cls = " is-frontier";
        } else if (f.visited.has(k)) {
          cls = " is-visited";
        }
        html += `<div class="wt-mz-cell wt-mono${cls}" data-mr="${r}" data-mc="${c}" title="(${r},${c})">${txt}</div>`;
      }
    }
    const grid = $("mz-grid");
    grid.innerHTML = html;
    grid.querySelectorAll(".wt-mz-cell").forEach((cell) => {
      cell.addEventListener("click", () => {
        const r = Number(cell.dataset.mr);
        const c = Number(cell.dataset.mc);
        const k = mzKey(r, c);
        if (k === sKey || k === eKey) return;
        stopMazePlay();
        if (mzWalls.has(k)) mzWalls.delete(k);
        else mzWalls.add(k);
        buildMazeFrames();
      });
    });

    $("mz-narration").textContent = f.msg;
    $("mz-stats").textContent = `已探索格子：${f.visited.size} · ${isBfs ? "队列" : "栈"}内待探索：${f.frontier.length}${f.found ? ` · 最终路径长度：${f.pathLen} 步` : ""}`;

    $("mz-ds-title").textContent = isBfs ? "📦 当前队列 queue 状态（队首左 → 队尾右）" : "📚 当前栈 stack 状态（栈顶最右，后进先出）";
    const dsBox = $("mz-ds-box");
    if (!f.frontier.length) {
      dsBox.innerHTML = '<span class="wt-hint">空</span>';
    } else {
      const items = f.frontier.slice(0, 18);
      dsBox.innerHTML =
        items
          .map((pt, idx) => {
            const isHead = isBfs ? idx === 0 : idx === items.length - 1;
            return `<span class="wt-ds-chip${isHead ? " is-head" : ""}">(${pt[0]},${pt[1]})</span>`;
          })
          .join("") + (f.frontier.length > 18 ? `<span class="wt-hint">…共 ${f.frontier.length} 个</span>` : "");
    }

    $("mz-code-title").textContent = isBfs ? "C++11 标准 BFS 模板（带中文注释）" : "C++11 标准 DFS 模板（带中文注释）";
    const lines = MZ_CODES[algo] || [];
    $("mz-code").innerHTML = lines
      .map((ln, i) => {
        const cmIdx = ln.indexOf("//");
        const formatted =
          cmIdx >= 0
            ? esc(ln.slice(0, cmIdx)) + `<span class="wt-cm">${esc(ln.slice(cmIdx))}</span>`
            : esc(ln);
        return `<span class="wt-code-line${i === f.line ? " is-active" : ""}"><span class="wt-ln">${i + 1}</span>${formatted}</span>`;
      })
      .join("");
  }

  function toggleMazePlay() {
    if (mzTimer) {
      stopMazePlay();
      return;
    }
    if (mzPos >= mzFrames.length - 1) mzPos = 0;
    $("mz-play").textContent = "⏸ 暂停";
    const spd = Number($("mz-speed").value) || 4;
    const ms = [450, 260, 140, 75, 35][spd - 1] || 75;
    mzTimer = setInterval(() => {
      if (mzPos < mzFrames.length - 1) {
        mzPos++;
        renderMazeFrame();
      } else {
        stopMazePlay();
      }
    }, ms);
  }

  /* ===================== LEVEL FILTERING ===================== */
  function applyLevelFilter(lvl) {
    document.querySelectorAll(".wt-lvl-pill").forEach((p) => {
      p.classList.toggle("active", p.dataset.lvlFilter === lvl);
    });
    let firstVisibleTab = null;
    let activeVisible = false;
    document.querySelectorAll(".wt-mod-group").forEach((grp) => {
      let visibleInMod = 0;
      grp.querySelectorAll(".wt-tab").forEach((btn) => {
        const lvls = (btn.dataset.lvls || "").split(/\s+/);
        const show = lvl === "all" || lvls.includes(lvl);
        btn.hidden = !show;
        if (show) {
          visibleInMod++;
          if (!firstVisibleTab) firstVisibleTab = btn.dataset.wtTab;
          if (btn.classList.contains("active")) activeVisible = true;
        }
      });
      grp.classList.toggle("is-empty", visibleInMod === 0);
    });
    if (!activeVisible && firstVisibleTab) {
      stopAlgoPlay();
      stopMazePlay();
      switchTab(firstVisibleTab);
    }
  }

  /* ===================== LIVE VISIT & TOOL USAGE STATS ===================== */
  const USAGE_KEYS = ["radix", "bit", "ascii", "algo", "complexity", "maze"];
  const usageState = {
    visits: null,
    total: null,
    tools: {},
    lastTrackAt: {},
    ready: false,
  };

  function fmtNum(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "—";
    return n.toLocaleString("zh-CN");
  }

  async function apiViewCount(slug, method) {
    try {
      const res = await fetch(`/api/views/${encodeURIComponent(slug)}`, {
        method: method || "GET",
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && typeof data.views === "number") return data.views;
      return null;
    } catch (_) {
      return null;
    }
  }

  function renderUsageUI() {
    const hasVisits = typeof usageState.visits === "number";
    const hasTotal = typeof usageState.total === "number";
    const anyTool = USAGE_KEYS.some((k) => typeof usageState.tools[k] === "number");
    if (!hasVisits && !hasTotal && !anyTool) return;

    const hero = $("wt-usage-hero");
    if (hero) hero.hidden = false;

    const visitsVal = hasVisits ? fmtNum(usageState.visits) : "—";
    const sumTools = USAGE_KEYS.reduce((acc, k) => acc + (typeof usageState.tools[k] === "number" ? usageState.tools[k] : 0), 0);
    const totalNum = hasTotal ? Math.max(usageState.total, sumTools) : sumTools;

    if ($("wt-usage-visits")) $("wt-usage-visits").textContent = visitsVal;
    // Keep eyebrow minimal: hide '演示 0' until at least 1 interaction exists
    const showTotal = totalNum > 0;
    if ($("wt-usage-total-sep")) $("wt-usage-total-sep").hidden = !showTotal;
    if ($("wt-usage-total-wrap")) $("wt-usage-total-wrap").hidden = !showTotal;
    if ($("wt-usage-total")) $("wt-usage-total").textContent = fmtNum(totalNum);

    USAGE_KEYS.forEach((k) => {
      const v = usageState.tools[k];
      const lbl = $(`wt-us-${k}`);
      if (lbl) lbl.textContent = typeof v === "number" ? `${fmtNum(v)} 次` : "0 次";
    });
  }

  async function initUsageStats() {
    const [visits, total, ...toolCounts] = await Promise.all([
      apiViewCount("wiki-tools-visits", "POST"),
      apiViewCount("wiki-tools-uses-total", "GET"),
      ...USAGE_KEYS.map((k) => apiViewCount(`wiki-tools-use-${k}`, "GET")),
    ]);
    usageState.visits = visits;
    usageState.total = total;
    USAGE_KEYS.forEach((k, i) => {
      usageState.tools[k] = toolCounts[i];
    });
    usageState.ready = true;
    renderUsageUI();
  }

  async function trackToolUse(toolKey) {
    if (!USAGE_KEYS.includes(toolKey)) return;
    const now = Date.now();
    if (usageState.lastTrackAt[toolKey] && now - usageState.lastTrackAt[toolKey] < 30000) return;
    usageState.lastTrackAt[toolKey] = now;

    const [tVal, totalVal] = await Promise.all([
      apiViewCount(`wiki-tools-use-${toolKey}`, "POST"),
      apiViewCount("wiki-tools-uses-total", "POST"),
    ]);
    if (typeof tVal === "number") usageState.tools[toolKey] = tVal;
    if (typeof totalVal === "number") usageState.total = totalVal;
    renderUsageUI();
  }

  /* ===================== WIRE EVENTS & BOOT ===================== */
  function boot() {
    document.querySelectorAll(".wt-tab").forEach((b) => {
      b.addEventListener("click", () => {
        stopAlgoPlay();
        stopMazePlay();
        switchTab(b.dataset.wtTab);
        trackToolUse(b.dataset.wtTab);
      });
    });

    document.querySelectorAll(".wt-usage-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.usageTool;
        if (!key) return;
        const det = $("wt-usage-hero");
        if (det) det.removeAttribute("open");
        applyLevelFilter("all");
        stopAlgoPlay();
        stopMazePlay();
        switchTab(key);
        trackToolUse(key);
        const panel = $(`wt-panel-${key}`);
        if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    // Close popover cleanly when clicking outside
    document.addEventListener("click", (e) => {
      const det = $("wt-usage-hero");
      if (det && det.hasAttribute("open") && !det.contains(e.target)) {
        det.removeAttribute("open");
      }
    });

    document.querySelectorAll(".wt-lvl-pill").forEach((p) => {
      p.addEventListener("click", () => applyLevelFilter(p.dataset.lvlFilter));
    });

    // Tool 1 events
    ["rx-input", "rx-base", "rx-bits"].forEach((id) => {
      $(id).addEventListener("input", () => { renderRadix(); trackToolUse("radix"); });
      $(id).addEventListener("change", () => { renderRadix(); trackToolUse("radix"); });
    });
    document.querySelectorAll("[data-rx-demo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [v, b] = btn.dataset.rxDemo.split("|");
        $("rx-input").value = v;
        $("rx-base").value = b;
        renderRadix();
        trackToolUse("radix");
      });
    });

    // Tool 2 events
    ["bt-a", "bt-b", "bt-op", "bt-bits"].forEach((id) => {
      $(id).addEventListener("input", () => { renderBitwise(); trackToolUse("bit"); });
      $(id).addEventListener("change", () => { renderBitwise(); trackToolUse("bit"); });
    });
    document.querySelectorAll("[data-bt-demo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [a, op, b] = btn.dataset.btDemo.split("|");
        $("bt-a").value = a;
        $("bt-op").value = op;
        $("bt-b").value = b;
        renderBitwise();
        trackToolUse("bit");
      });
    });

    // Tool 3 (ASCII) events
    ["as-input", "as-shift"].forEach((id) => {
      $(id).addEventListener("input", () => { renderAscii(); trackToolUse("ascii"); });
      $(id).addEventListener("change", () => { renderAscii(); trackToolUse("ascii"); });
    });
    document.querySelectorAll("[data-as-demo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("as-input").value = btn.dataset.asDemo;
        renderAscii();
        trackToolUse("ascii");
      });
    });

    // Tool 4 (Algo) events
    $("al-algo").addEventListener("change", () => {
      stopAlgoPlay();
      $("al-target-wrap").hidden = $("al-algo").value !== "bsearch";
      buildAlgoFrames();
      trackToolUse("algo");
    });
    $("al-arr").addEventListener("change", () => {
      stopAlgoPlay();
      buildAlgoFrames();
      trackToolUse("algo");
    });
    $("al-target").addEventListener("change", () => {
      stopAlgoPlay();
      buildAlgoFrames();
      trackToolUse("algo");
    });
    $("al-play").addEventListener("click", () => { toggleAlgoPlay(); trackToolUse("algo"); });
    $("al-prev").addEventListener("click", () => {
      stopAlgoPlay();
      if (algoPos > 0) {
        algoPos--;
        renderAlgoFrame();
      }
      trackToolUse("algo");
    });
    $("al-next").addEventListener("click", () => {
      stopAlgoPlay();
      if (algoPos < algoFrames.length - 1) {
        algoPos++;
        renderAlgoFrame();
      }
      trackToolUse("algo");
    });
    $("al-reset").addEventListener("click", () => {
      stopAlgoPlay();
      algoPos = 0;
      renderAlgoFrame();
    });
    $("al-random").addEventListener("click", () => {
      stopAlgoPlay();
      const arr = Array.from({ length: 8 }, () => Math.floor(Math.random() * 88) + 5);
      $("al-arr").value = arr.join(", ");
      $("al-target").value = arr[Math.floor(arr.length / 2)];
      buildAlgoFrames();
      trackToolUse("algo");
    });
    $("al-speed").addEventListener("input", () => {
      if (algoTimer) {
        stopAlgoPlay();
        toggleAlgoPlay();
      }
    });

    // Tool 5 (Complexity & Memory) events
    ["cx-n", "cx-tl"].forEach((id) => {
      $(id).addEventListener("input", () => { renderComplexity(); trackToolUse("complexity"); });
      $(id).addEventListener("change", () => { renderComplexity(); trackToolUse("complexity"); });
    });
    document.querySelectorAll("[data-cx-n]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("cx-n").value = btn.dataset.cxN;
        renderComplexity();
        trackToolUse("complexity");
      });
    });
    ["mem-type", "mem-d1", "mem-d2"].forEach((id) => {
      $(id).addEventListener("input", () => { renderMemory(); trackToolUse("complexity"); });
      $(id).addEventListener("change", () => { renderMemory(); trackToolUse("complexity"); });
    });

    // Tool 6 (Maze BFS vs DFS) events
    $("mz-algo").addEventListener("change", () => {
      stopMazePlay();
      buildMazeFrames();
      trackToolUse("maze");
    });
    $("mz-preset").addEventListener("change", () => {
      stopMazePlay();
      mzWalls = new Set(MZ_PRESETS[$("mz-preset").value] || []);
      buildMazeFrames();
      trackToolUse("maze");
    });
    $("mz-play").addEventListener("click", () => { toggleMazePlay(); trackToolUse("maze"); });
    $("mz-prev").addEventListener("click", () => {
      stopMazePlay();
      if (mzPos > 0) {
        mzPos--;
        renderMazeFrame();
      }
      trackToolUse("maze");
    });
    $("mz-next").addEventListener("click", () => {
      stopMazePlay();
      if (mzPos < mzFrames.length - 1) {
        mzPos++;
        renderMazeFrame();
      }
      trackToolUse("maze");
    });
    $("mz-jump-end").addEventListener("click", () => {
      stopMazePlay();
      mzPos = mzFrames.length - 1;
      renderMazeFrame();
      trackToolUse("maze");
    });
    $("mz-reset").addEventListener("click", () => {
      stopMazePlay();
      mzPos = 0;
      renderMazeFrame();
    });
    $("mz-speed").addEventListener("input", () => {
      if (mzTimer) {
        stopMazePlay();
        toggleMazePlay();
      }
    });

    // Initial render of all 6 tools
    renderRadix();
    renderBitwise();
    renderAscii();
    buildAlgoFrames();
    renderComplexity();
    renderMemory();
    buildMazeFrames();

    // Respect ?tab= URL parameter
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (["radix", "bit", "ascii", "algo", "complexity", "maze"].includes(tab)) {
      switchTab(tab, true);
    }

    // Fetch live visit & per-tool usage counts
    initUsageStats();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
