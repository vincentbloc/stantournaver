/* 여행 도구 모음 — 환율·현지 시각·무비자 체류일·경비·현지어 카드·준비물 체크리스트 (+골프 라운드비·사입 원가)
   설정은 페이지의 window.TT 객체로 받는다. 외부 라이브러리 없음. 환율만 open.er-api.com에서 받아오고, 실패하면 기본값을 쓴다. */
(function () {
  "use strict";
  var C = window.TT || {};
  var root = document.getElementById("tt");
  if (!root) return;

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "cls") e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function fmt(n, d) {
    if (!isFinite(n)) return "-";
    return n.toLocaleString("ko-KR", { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: 0 });
  }
  function num(v) { var n = parseFloat(String(v).replace(/[^0-9.\-]/g, "")); return isFinite(n) ? n : 0; }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem("tt:" + k)); localStorage.setItem("tt:" + k, JSON.stringify(v)); } catch (e) { return null; } }
  function card(id, title, lead, body) {
    var s = el("section", { cls: "tt-card", id: id }, [el("h2", { text: title }), lead ? el("p", { cls: "tt-lead", text: lead }) : null]);
    body.forEach(function (b) { s.appendChild(b); });
    return s;
  }
  function field(label, input, suffix) {
    return el("label", { cls: "tt-field" }, [el("span", { cls: "tt-lab", text: label }), el("span", { cls: "tt-in" }, [input, suffix ? el("em", { text: suffix }) : null])]);
  }
  function numInput(val, step) {
    return el("input", { type: "text", inputmode: "decimal", value: String(val), autocomplete: "off", "data-step": step || "" });
  }

  /* ---------- 환율 ---------- */
  var CUR = C.currencies || [{ code: "CNY", name: "중국 위안", sym: "¥", krw: 200 }];
  var rates = {}; CUR.forEach(function (c) { rates[c.code] = c.krw; });
  var rateInfo = { live: false, date: "" };
  var rateListeners = [];
  function onRates(f) { rateListeners.push(f); }
  function krwPer(code) { return rates[code] || 1; }
  function curOf(code) { for (var i = 0; i < CUR.length; i++) if (CUR[i].code === code) return CUR[i]; return CUR[0]; }
  function loadRates() {
    var cached = store("fx");
    var fresh = cached && cached.t && (Date.now() - cached.t < 6 * 3600 * 1000);
    function apply(r, date) {
      CUR.forEach(function (c) { if (r[c.code]) rates[c.code] = 1 / r[c.code]; });
      rateInfo = { live: true, date: date };
      rateListeners.forEach(function (f) { f(); });
    }
    if (cached && cached.r) apply(cached.r, cached.d);
    if (fresh) return;
    fetch("https://open.er-api.com/v6/latest/KRW").then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.result === "success" && j.rates) {
        var d = new Date((j.time_last_update_unix || 0) * 1000);
        var ds = d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate();
        store("fx", { t: Date.now(), r: j.rates, d: ds });
        apply(j.rates, ds);
      }
    }).catch(function () {});
  }

  function fxTool() {
    var sel = el("select", { "aria-label": "통화" });
    CUR.forEach(function (c) { sel.appendChild(el("option", { value: c.code, text: c.name + " (" + c.code + ")" })); });
    var local = numInput(CUR[0].start || 100);
    var krw = numInput("");
    var symL = el("em", { text: CUR[0].sym });
    var note = el("p", { cls: "tt-note" });
    var table = el("div", { cls: "tt-grid4" });
    var last = "local";
    function cur() { for (var i = 0; i < CUR.length; i++) if (CUR[i].code === sel.value) return CUR[i]; return CUR[0]; }
    function calc() {
      var c = cur(), r = krwPer(c.code);
      symL.textContent = c.sym;
      if (last === "local") krw.value = fmt(num(local.value) * r);
      else local.value = fmt(num(krw.value) / r, r < 1 ? 0 : 2);
      note.textContent = (rateInfo.live ? "오늘 환율 " + rateInfo.date + " 기준" : "기본 환율(대략) 기준") + " · 1 " + c.code + " = " + fmt(r, r < 10 ? 3 : 1) + "원. 실제 환전·카드 결제 금액은 수수료 때문에 1~3% 더 나올 수 있어요.";
      table.innerHTML = "";
      (c.quick || [10, 50, 100, 500]).forEach(function (q) {
        table.appendChild(el("button", { type: "button", cls: "tt-chip" }, [el("b", { text: c.sym + fmt(q) }), el("span", { text: fmt(q * r) + "원" })]));
        table.lastChild.addEventListener("click", function () { local.value = fmt(q); last = "local"; calc(); });
      });
    }
    local.addEventListener("input", function () { last = "local"; calc(); });
    krw.addEventListener("input", function () { last = "krw"; calc(); });
    sel.addEventListener("change", function () { last = "local"; calc(); });
    onRates(calc); calc();
    var row = el("div", { cls: "tt-row2" }, [
      el("label", { cls: "tt-field" }, [el("span", { cls: "tt-lab", text: "현지 돈" }), el("span", { cls: "tt-in" }, [local, symL])]),
      field("한국 돈", krw, "원")
    ]);
    return card("fx", "환율 계산기", "현지 가격표를 원화로 바로 바꿔 보세요. 숫자를 어느 칸에 넣어도 계산돼요.", [CUR.length > 1 ? field("통화", sel) : null, row, el("p", { cls: "tt-sub", text: "자주 보는 금액" }), table, note].filter(Boolean));
  }

  /* ---------- 현지 시각 ---------- */
  function clockTool() {
    var zones = [{ name: "한국", tz: "Asia/Seoul" }].concat(C.zones || [{ name: "중국", tz: "Asia/Shanghai" }]);
    var wrap = el("div", { cls: "tt-clocks" });
    var cells = zones.map(function (z) {
      var t = el("b"), d = el("span"), diff = el("small");
      wrap.appendChild(el("div", { cls: "tt-clock" }, [el("span", { cls: "tt-lab", text: z.name }), t, d, diff]));
      return { z: z, t: t, d: d, diff: diff };
    });
    function off(tz, now) {
      var s = now.toLocaleString("en-US", { timeZone: tz, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
      var m = s.match(/(\d+)\/(\d+)\/(\d+),\s*(\d+):(\d+)/);
      return Date.UTC(+m[3], +m[1] - 1, +m[2], +m[4] % 24, +m[5]);
    }
    function tick() {
      var now = new Date(), base = off("Asia/Seoul", now);
      cells.forEach(function (c) {
        c.t.textContent = now.toLocaleTimeString("ko-KR", { timeZone: c.z.tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
        c.d.textContent = now.toLocaleDateString("ko-KR", { timeZone: c.z.tz, month: "long", day: "numeric", weekday: "short" });
        var h = Math.round((off(c.z.tz, now) - base) / 3600000);
        c.diff.textContent = c.z.tz === "Asia/Seoul" ? "기준" : (h === 0 ? "시차 없음" : "한국보다 " + Math.abs(h) + "시간 " + (h < 0 ? "느림" : "빠름"));
      });
    }
    tick(); setInterval(tick, 15000);
    var conv = el("div", { cls: "tt-row2" });
    var kt = el("input", { type: "time", value: "09:00", "aria-label": "한국 시각" });
    var out = el("p", { cls: "tt-big" });
    function c2() {
      var p = kt.value.split(":"); if (p.length < 2) return;
      var now = new Date(), base = off("Asia/Seoul", now);
      out.textContent = zones.slice(1).map(function (z) {
        var h = Math.round((off(z.tz, now) - base) / 3600000);
        var mins = (+p[0] * 60 + +p[1] + h * 60 + 1440) % 1440;
        var hh = Math.floor(mins / 60), mm = mins % 60;
        return z.name + " " + (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;
      }).join(" · ");
    }
    kt.addEventListener("input", c2); c2();
    conv.appendChild(field("한국 시각이", kt));
    conv.appendChild(el("div", { cls: "tt-field" }, [el("span", { cls: "tt-lab", text: "현지 시각은" }), out]));
    return card("clock", "현지 시각·시차", "비행기 시간, 체크인 시간, 가족에게 연락할 시간을 맞출 때 쓰세요.", [wrap, conv]);
  }

  /* ---------- 무비자 체류일 ---------- */
  function visaTool() {
    var V = C.visa || [{ name: "중국 무비자", days: 30, nextDay: true }];
    var sel = el("select", { "aria-label": "나라" });
    V.forEach(function (v, i) { sel.appendChild(el("option", { value: i, text: v.name + " (" + v.days + "일)" })); });
    var today = new Date(); today.setHours(0, 0, 0, 0);
    function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    var inD = el("input", { type: "date", value: iso(today), "aria-label": "입국일" });
    var outD = el("input", { type: "date", value: "", "aria-label": "출국 예정일" });
    var res = el("div", { cls: "tt-result" });
    function kd(d) { return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "short" }); }
    function calc() {
      var v = V[+sel.value] || V[0];
      if (!inD.value) return;
      var a = new Date(inD.value + "T00:00:00");
      var last = new Date(a); last.setDate(last.getDate() + v.days - (v.nextDay ? 0 : 1));
      res.innerHTML = "";
      res.appendChild(el("p", { cls: "tt-big" }, ["늦어도 ", el("b", { text: kd(last) }), "까지 출국"]));
      if (outD.value) {
        var b = new Date(outD.value + "T00:00:00");
        var stay = Math.round((b - a) / 86400000);
        var ok = b <= last;
        res.appendChild(el("p", { cls: ok ? "tt-ok" : "tt-bad", text: ok ? "출국 예정일은 기간 안이에요. (" + stay + "박, 남는 날 " + Math.round((last - b) / 86400000) + "일)" : "출국 예정일이 " + Math.round((b - last) / 86400000) + "일 넘어요. 비자를 따로 받거나 일정을 줄여야 해요." }));
      }
      res.appendChild(el("p", { cls: "tt-note", text: v.note || "" }));
    }
    [sel, inD, outD].forEach(function (x) { x.addEventListener("input", calc); x.addEventListener("change", calc); });
    calc();
    return card("visa", "무비자 체류일 계산", "입국일을 넣으면 언제까지 나가야 하는지 알려 드려요. 출국 예정일을 넣으면 기간 안인지도 확인해요.", [V.length > 1 ? field("나라", sel) : null, el("div", { cls: "tt-row2" }, [field("입국일", inD), field("출국 예정일(선택)", outD)]), res].filter(Boolean));
  }

  /* ---------- 경비 ---------- */
  function budgetTool() {
    var B = C.budget || {};
    var c0 = curOf(B.cur);
    var items = B.items || [["숙소 (1박, 방 1개)", 400], ["식비 (1인 1일)", 150], ["교통 (1인 1일)", 50], ["입장료·체험 (1인 1일)", 100]];
    var nights = numInput(B.nights || 3), people = numInput(B.people || 2), flight = numInput(B.flight || 300000);
    var ins = items.map(function (it) { return numInput(it[1]); });
    var res = el("div", { cls: "tt-result" });
    function calc() {
      var n = num(nights.value), p = Math.max(1, num(people.value)), days = n + 1, r = krwPer(c0.code);
      var hotel = num(ins[0].value) * n;
      var perDay = 0; for (var i = 1; i < ins.length; i++) perDay += num(ins[i].value);
      var local = hotel + perDay * p * days;
      var total = local * r + num(flight.value) * p;
      res.innerHTML = "";
      res.appendChild(el("p", { cls: "tt-big" }, ["총 ", el("b", { text: fmt(Math.round(total / 1000) * 1000) + "원" }), " · 1인 " + fmt(Math.round(total / p / 1000) * 1000) + "원"]));
      res.appendChild(el("p", { cls: "tt-sub", text: "현지에서 쓰는 돈 " + c0.sym + fmt(local) + " (약 " + fmt(local * r) + "원) + 항공권 " + fmt(num(flight.value) * p) + "원" }));
      res.appendChild(el("p", { cls: "tt-note", text: "현지 돈은 하루 " + c0.sym + fmt(perDay * p) + "쯤 결제수단(" + (B.pay || "알리페이·카드") + ")에 넣어 두면 넉넉해요. 기본값은 흔한 중간 수준 예시라 일정에 맞게 바꿔 쓰세요." }));
    }
    var grid = el("div", { cls: "tt-row3" }, [field(n2("박 수"), nights, "박"), field("인원", people, "명"), field("항공권 (1인 왕복)", flight, "원")]);
    function n2(s) { return s; }
    var grid2 = el("div", { cls: "tt-row2" });
    items.forEach(function (it, i) { grid2.appendChild(field(it[0], ins[i], c0.sym)); });
    [nights, people, flight].concat(ins).forEach(function (x) { x.addEventListener("input", calc); });
    onRates(calc); calc();
    return card("budget", B.title || "여행 경비 계산기", B.lead || "박 수와 인원만 바꿔도 대략적인 총경비가 나와요. 현지 금액은 " + c0.name + "로 넣어요.", [grid, grid2, res]);
  }

  /* ---------- 현지어 카드 ---------- */
  var overlay;
  function show(big, small, small2) {
    if (!overlay) {
      overlay = el("div", { cls: "tt-ov", role: "dialog", "aria-modal": "true", "aria-label": "크게 보기" });
      overlay.addEventListener("click", function () { overlay.classList.remove("on"); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") overlay.classList.remove("on"); });
      document.body.appendChild(overlay);
    }
    overlay.innerHTML = "";
    overlay.appendChild(el("div", { cls: "tt-ov-in" }, [el("p", { cls: "tt-ov-big", text: big }), small ? el("p", { cls: "tt-ov-s", text: small }) : null, small2 ? el("p", { cls: "tt-ov-s2", text: small2 }) : null, el("p", { cls: "tt-ov-x", text: "화면을 누르면 닫혀요" })]));
    overlay.classList.add("on");
  }
  function phraseTool() {
    var P = C.phrases || { lang: "중국어", groups: [] };
    var kids = [];
    var addr = el("textarea", { rows: "2", placeholder: P.addrPh || "예: 青岛市市南区香港中路 OO酒店", "aria-label": "주소" });
    addr.value = store("addr") || "";
    var showBtn = el("button", { type: "button", cls: "tt-btn", text: "기사님께 크게 보여주기" });
    showBtn.addEventListener("click", function () { if (addr.value.trim()) { store("addr", addr.value); show(addr.value.trim(), P.addrSay || "请带我去这个地址。", "이 주소로 가 주세요"); } else addr.focus(); });
    kids.push(el("div", { cls: "tt-addr" }, [el("span", { cls: "tt-lab", text: "숙소 주소 카드 (현지어로 붙여 넣기, 이 기기에만 저장)" }), addr, showBtn]));
    P.groups.forEach(function (g) {
      kids.push(el("p", { cls: "tt-sub", text: g.name }));
      var box = el("div", { cls: "tt-phr" });
      g.items.forEach(function (it) {
        var b = el("button", { type: "button", cls: "tt-ph" }, [el("span", { text: it[0] }), el("b", { text: it[1] }), it[2] ? el("small", { text: it[2] }) : null]);
        b.addEventListener("click", function () { show(it[1], it[2], it[0]); });
        box.appendChild(b);
      });
      kids.push(box);
    });
    return card("phrase", P.title || (P.lang + " 보여주기 카드"), "말이 안 통할 때 누르면 화면 가득 크게 떠요. 휴대폰을 그대로 보여 주세요.", kids);
  }

  /* ---------- 준비물 ---------- */
  function checkTool() {
    var L = C.checklist || [];
    var saved = store("check:" + (C.key || "x")) || {};
    var total = 0, bar = el("i"), cnt = el("span");
    var kids = [el("div", { cls: "tt-prog" }, [el("div", { cls: "tt-bar" }, [bar]), cnt])];
    function upd() {
      var done = 0; for (var k in saved) if (saved[k]) done++;
      cnt.textContent = done + " / " + total + " 챙김";
      bar.style.width = (total ? done / total * 100 : 0) + "%";
      store("check:" + (C.key || "x"), saved);
    }
    L.forEach(function (g, gi) {
      kids.push(el("p", { cls: "tt-sub", text: g.name }));
      var ul = el("ul", { cls: "tt-list" });
      g.items.forEach(function (it, ii) {
        var id = gi + "-" + ii; total++;
        var cb = el("input", { type: "checkbox" }); cb.checked = !!saved[id];
        cb.addEventListener("change", function () { saved[id] = cb.checked; upd(); });
        var txt = typeof it === "string" ? it : it[0];
        var tip = typeof it === "string" ? "" : it[1];
        ul.appendChild(el("li", {}, [el("label", {}, [cb, el("span", {}, [el("b", { text: txt }), tip ? el("small", { text: tip }) : null])])]));
      });
      kids.push(ul);
    });
    var reset = el("button", { type: "button", cls: "tt-btn tt-ghost", text: "체크 모두 지우기" });
    reset.addEventListener("click", function () { saved = {}; root.querySelectorAll("#check input[type=checkbox]").forEach(function (c) { c.checked = false; }); upd(); });
    kids.push(reset);
    var s = card("check", C.checkTitle || "출발 전 준비물 체크리스트", "체크한 내용은 이 휴대폰(브라우저)에 저장돼요. 다시 들어와도 그대로예요.", kids);
    upd();
    return s;
  }

  /* ---------- 골프 라운드 비용 ---------- */
  function golfTool() {
    var G = C.golf || {};
    var c0 = CUR[0];
    var green = numInput(G.green || 800), caddie = numInput(G.caddie || 200), cart = numInput(G.cart || 150), tip = numInput(G.tip || 100), rounds = numInput(G.rounds || 3), people = numInput(G.people || 4);
    var share = el("input", { type: "checkbox" }); share.checked = true;
    var res = el("div", { cls: "tt-result" });
    function calc() {
      var r = krwPer(c0.code), p = Math.max(1, num(people.value)), n = num(rounds.value);
      var cartPer = share.checked ? num(cart.value) / 2 : num(cart.value);
      var one = num(green.value) + num(caddie.value) + cartPer + num(tip.value);
      res.innerHTML = "";
      res.appendChild(el("p", { cls: "tt-big" }, ["1인 1라운드 ", el("b", { text: c0.sym + fmt(one) }), " (약 " + fmt(Math.round(one * r / 1000) * 1000) + "원)"]));
      res.appendChild(el("p", { cls: "tt-sub", text: n + "라운드 1인 " + c0.sym + fmt(one * n) + " · " + p + "명 합계 " + c0.sym + fmt(one * n * p) + " (약 " + fmt(Math.round(one * n * p * r / 10000) * 10000) + "원)" }));
      res.appendChild(el("p", { cls: "tt-note", text: G.note || "캐디피·카트비 포함 여부는 골프장마다 달라요. 예약할 때 그린피에 무엇이 들어 있는지 꼭 물어보세요." }));
    }
    [green, caddie, cart, tip, rounds, people].forEach(function (x) { x.addEventListener("input", calc); });
    share.addEventListener("change", calc);
    onRates(calc); calc();
    return card("golf", "라운드 비용 계산기", "그린피·캐디피·카트비·캐디팁을 넣으면 1인 비용과 일행 총액이 나와요.", [
      el("div", { cls: "tt-row2" }, [field("그린피", green, c0.sym), field("캐디피", caddie, c0.sym), field("카트비 (1대)", cart, c0.sym), field("캐디팁", tip, c0.sym)]),
      el("label", { cls: "tt-check" }, [share, " 카트는 2인 1대로 나눠 내요"]),
      el("div", { cls: "tt-row2" }, [field("라운드 수", rounds, "회"), field("인원", people, "명")]), res]);
  }

  /* ---------- 사입 원가 ---------- */
  function domaeTool() {
    var D = C.domae || {};
    var c0 = CUR[0];
    var price = numInput(D.price || 25), qty = numInput(D.qty || 100), fee = numInput(D.fee || 5), ship = numInput(D.ship || 6000), kg = numInput(D.kg || 0.3), duty = numInput(D.duty || 13), vat = numInput(10), sell = numInput(D.sell || 19900);
    var res = el("div", { cls: "tt-result" });
    function calc() {
      var r = krwPer(c0.code), q = Math.max(1, num(qty.value));
      var goods = num(price.value) * q * r;
      var agent = goods * num(fee.value) / 100;
      var freight = num(ship.value) * num(kg.value) * q;
      var cif = goods + freight;
      var dutyW = cif * num(duty.value) / 100;
      var vatW = (cif + dutyW) * num(vat.value) / 100;
      var total = goods + agent + freight + dutyW + vatW;
      var unit = total / q;
      var s = num(sell.value);
      res.innerHTML = "";
      res.appendChild(el("p", { cls: "tt-big" }, ["개당 원가 ", el("b", { text: fmt(Math.round(unit)) + "원" }), " · 총 " + fmt(Math.round(total / 1000) * 1000) + "원"]));
      res.appendChild(el("p", { cls: "tt-sub", text: "물건값 " + fmt(goods) + " + 대행 " + fmt(agent) + " + 운송 " + fmt(freight) + " + 관세 " + fmt(dutyW) + " + 부가세 " + fmt(vatW) + "원" }));
      if (s > 0) { var m = (s - unit) / s * 100; res.appendChild(el("p", { cls: m >= 30 ? "tt-ok" : "tt-bad", text: "판매가 " + fmt(s) + "원이면 개당 " + fmt(Math.round(s - unit)) + "원 남아요 (마진 " + fmt(m, 1) + "%). 판매 수수료·택배비·반품은 빠진 숫자예요." })); }
      res.appendChild(el("p", { cls: "tt-note", text: D.note || "관세율은 품목(HS 코드)마다 달라요. 의류는 보통 13%, FTA 원산지 증명이 있으면 낮아질 수 있어요. 개인 자가사용 소액은 면세 기준이 따로 있어요." }));
    }
    [price, qty, fee, ship, kg, duty, vat, sell].forEach(function (x) { x.addEventListener("input", calc); });
    onRates(calc); calc();
    return card("domae", "사입 원가 계산기", "도매가(위안)에 대행 수수료·해운/항공 운임·관세·부가세를 더해 개당 원가와 마진을 계산해요.", [
      el("div", { cls: "tt-row2" }, [field("도매 단가", price, c0.sym), field("수량", qty, "개"), field("구매대행 수수료", fee, "%"), field("판매 예정가", sell, "원")]),
      el("div", { cls: "tt-row2" }, [field("운임 (kg당)", ship, "원"), field("개당 무게", kg, "kg"), field("관세율", duty, "%"), field("부가세", vat, "%")]), res]);
  }

  var MAKERS = { fx: fxTool, clock: clockTool, visa: visaTool, budget: budgetTool, phrase: phraseTool, check: checkTool, golf: golfTool, domae: domaeTool };
  var NAMES = { fx: "환율", clock: "현지 시각", visa: "무비자 날짜", budget: "경비", phrase: "현지어 카드", check: "준비물", golf: "라운드 비용", domae: "사입 원가" };
  var order = C.tools || ["fx", "clock", "visa", "budget", "phrase", "check"];
  var nav = el("nav", { cls: "tt-nav", "aria-label": "도구 바로가기" });
  order.forEach(function (k) { nav.appendChild(el("a", { href: "#" + k, text: NAMES[k] })); });
  root.appendChild(nav);
  order.forEach(function (k) { if (MAKERS[k]) root.appendChild(MAKERS[k]()); });
  loadRates();
})();
