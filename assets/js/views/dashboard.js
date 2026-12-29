/* صفحة الرئيسية */
(function () {
  'use strict';
  var U = window.U, M = window.M, VH = window.VH, Views = window.Views = window.Views || {};

  function deltaHtml(cur, prev, goodWhenDown) {
    if (!prev) return '<span class="muted">مفيش مقارنة</span>';
    var pct = Math.round(((cur - prev) / Math.abs(prev)) * 100);
    if (!isFinite(pct)) return '';
    if (Math.abs(pct) < 1) return '<span class="muted">زي الشهر اللي فات</span>';
    var up = pct >= 0;
    var good = goodWhenDown ? !up : up;
    return '<span class="delta ' + (good ? 'up' : 'down') + '">' + (up ? '▲' : '▼') + ' ' + Math.abs(pct) + '%</span> عن الشهر اللي فات';
  }

  Views.dashboard = {
    title: 'الرئيسية',
    icon: 'home',
    sub: function () { return 'نظرة سريعة على فلوسك'; },

    render: function () {
      var m = M.state.month;
      var day = M.state.day || null;
      var s = M.monthStats(m, day);
      var t = M.totals();
      var pExp = VH.can('tx_expense'), pInc = VH.can('tx_income');
      var pAcc = VH.can('accounts'), pCards = VH.can('cards'), pLoan = VH.can('tx_loan');

      var accs = pAcc ? M.accountsOrdered() : [];
      var totalCash = 0, cashBox = 0;
      accs.forEach(function (a) { var b = M.accountBalance(a.id); totalCash += b; if (a.kind === 'cash') cashBox += b; });

      /* صرف كل يوم في الشهر — للنبض الصغير */
      var byDay = {}, spent = 0;
      M.db.transactions.forEach(function (tx) {
        var d = String(tx.date || '').slice(0, 10);
        if (d.slice(0, 7) !== m) return;
        if (tx.type === 'expense') { byDay[d] = (byDay[d] || 0) + M.personalAmount(tx); spent++; }
      });
      var yv = +m.slice(0, 4), mv = +m.slice(5, 7);
      var daysInMonth = new Date(yv, mv, 0).getDate();
      var maxDay = 1;
      Object.keys(byDay).forEach(function (k) { if (byDay[k] > maxDay) maxDay = byDay[k]; });
      var spark = '';
      for (var d = 1; d <= daysInMonth; d++) {
        var iso = m + '-' + (d < 10 ? '0' + d : d);
        var amt = byDay[iso] || 0;
        var h = amt > 0 ? Math.max(8, Math.round(amt / maxDay * 100)) : 4;
        spark += '<i class="' + (amt > 0 ? (amt > maxDay * 0.66 ? 'hot' : 'on') : '') + '" style="height:' + h + '%"></i>';
      }

      /* ---------- العدّادات ---------- */
      var cells = '<div class="mq-cells">' +
        '<div class="mq-cell"><div class="lab"><span>إجمالي فلوسك</span><span>EGP</span></div>' +
          '<div class="num">' + U.money(totalCash, { bare: true }) + '</div>' +
          '<div class="foot">كاش ' + U.money(cashBox, { bare: true }) + ' · حسابات ومحافظ ' + U.money(totalCash - cashBox, { bare: true }) + '</div></div>' +
        (pInc ? '<div class="mq-cell"><div class="lab"><span>دخل الشهر</span><span>IN</span></div>' +
          '<div class="num in">' + U.money(s.income, { bare: true }) + '</div>' +
          '<div class="foot">' + U.monthLabel(m) + '</div></div>' : '') +
        (pExp ? '<div class="mq-cell"><div class="lab"><span>مصروف الشهر</span><span>OUT</span></div>' +
          '<div class="num out">' + U.money(s.expense, { bare: true }) + '</div>' +
          '<div class="foot">' + spent + ' حركة صرف</div></div>' : '') +
        (pInc && pExp ? '<div class="mq-cell"><div class="lab"><span>الصافي</span><span>NET</span></div>' +
          '<div class="num">' + U.money(s.net, { bare: true }) + '</div>' +
          '<div class="mq-spark">' + spark + '</div></div>' : '') +
        '</div>';

      /* ---------- دايرة الميزانية ---------- */
      var bud = (M.db.budgets || []).reduce(function (a, b) { return a + U.num(b.amount); }, 0);
      var pct = bud > 0 ? Math.min(100, Math.round(U.pct(s.expense, bud))) : 0;
      var dash = 301, fill = Math.round(dash * pct / 100);
      var gauge = '<div class="mq-panel"><h3>الميزانية الشهرية</h3><div class="mq-gauge">' +
        (bud > 0
          ? '<div class="lab" style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--ink-2)"><span>الميزانية</span><span>' + U.money(bud, { bare: true }) + '</span></div>' +
            '<div class="mq-dial"><svg viewBox="0 0 120 120">' +
            '<circle cx="60" cy="60" r="48" fill="none" stroke="var(--line)" stroke-width="13"/>' +
            '<circle cx="60" cy="60" r="48" fill="none" stroke="var(--ink)" stroke-width="13" stroke-dasharray="' + dash + '" stroke-dashoffset="' + (dash - fill) + '" transform="rotate(-90 60 60)"/>' +
            '</svg><div class="mid"><b>' + pct + '%</b><span>اتصرف من الميزانية</span></div></div>' +
            '<div class="mq-legend">' +
            '<div class="lg"><i style="background:var(--ink)"></i>مصروف <b>' + U.money(s.expense, { bare: true }) + '</b></div>' +
            '<div class="lg"><i style="background:var(--line)"></i>فاضل <b>' + U.money(Math.max(0, bud - s.expense), { bare: true }) + '</b></div>' +
            '</div>'
          : '<div class="hint">مفيش ميزانية محددة الشهر ده.</div>') +
        '</div></div>';

      /* ---------- الحسابات والكروت ---------- */
      var accRows = accs.map(function (a) {
        var b = M.accountBalance(a.id);
        var lbl = a.kind === 'cash' ? 'كاش' : a.kind === 'bank' ? 'بنك' : 'محفظة';
        return '<tr><td>' + U.esc(a.name) + '</td><td class="k"><span class="mq-pill">' + lbl + '</span></td>' +
          '<td class="k">' + U.money(b, { bare: true }) + '</td><td class="n"' + (b < 0 ? ' style="color:var(--money-out)"' : '') + '>' + U.money(b, { bare: true }) + '</td></tr>';
      }).join('');
      var cardRows = pCards ? M.cardsOrdered().map(function (c) {
        var used = M.cardUsed(c.id);
        return '<tr><td>' + U.esc(c.name) + '</td><td class="k"><span class="mq-pill">كارت</span></td>' +
          '<td class="k">' + (c.last4 ? '••' + U.esc(c.last4) : '—') + '</td>' +
          '<td class="n" style="color:var(--money-out)">' + U.money(used, { bare: true }) + '</td></tr>';
      }).join('') : '';
      var accPanel = '<div class="mq-panel"><h3>الحسابات والكروت</h3><table>' +
        '<thead><tr><th>الاسم</th><th>النوع</th><th>تفاصيل</th><th style="text-align:left">الرصيد</th></tr></thead>' +
        '<tbody>' + (accRows + cardRows || '<tr><td colspan="4" class="k">مفيش حسابات لسه</td></tr>') + '</tbody></table></div>';

      /* ---------- آخر الحركات ---------- */
      var recent = M.db.transactions.slice(0, 6);
      var txRows = recent.map(function (tx) {
        var cat = M.category(tx.categoryId);
        var title = tx.note || (cat ? cat.name : (tx.partyItem || 'حركة'));
        var sign = (tx.type === 'income' || tx.type === 'collect') ? 'in' : (tx.type === 'transfer' ? '' : 'out');
        return '<tr data-txn="' + U.esc(tx.id) + '"><td>' + U.esc(title) + '</td>' +
          '<td class="k">' + U.esc(cat ? cat.name : '—') + '</td>' +
          '<td class="k">' + U.esc(M.txnSourceName(tx)) + '</td>' +
          '<td class="n ' + sign + '" style="text-align:left">' + VH.signedAmount(tx) + '</td></tr>';
      }).join('');
      var txPanel = '<div class="mq-panel" style="border-top:1px solid var(--line)"><h3>آخر الحركات</h3><table>' +
        '<thead><tr><th>البيان</th><th>الصنف</th><th>الحساب</th><th style="text-align:left">المبلغ</th></tr></thead>' +
        '<tbody>' + (txRows || '<tr><td colspan="4" class="k">لسه مفيش حركات</td></tr>') + '</tbody></table></div>';

      /* ---------- العمود الجانبي ---------- */
      var dues = pCards ? M.cardsOrdered().map(function (c) {
        var due = U.nextDayOfMonth(c.dueDay);
        return { card: c, days: U.daysBetween(U.todayISO(), due), used: M.cardUsed(c.id) };
      }).sort(function (a, b) { return a.days - b.days; }).filter(function (x) { return x.used > 0; }).slice(0, 2) : [];
      var side = '<div class="mq-side">';
      if (dues.length) {
        side += '<div class="box"><div class="t">الجاي</div><div class="v" style="color:var(--money-out)">' + U.money(dues[0].used, { bare: true }) + '</div>' +
          '<div class="r"><span>سداد ' + U.esc(dues[0].card.name) + '</span><b>' + (dues[0].days === 0 ? 'النهاردة' : 'بعد ' + dues[0].days + ' يوم') + '</b></div>' +
          (dues[1] ? '<div class="r"><span>سداد ' + U.esc(dues[1].card.name) + '</span><b>' + U.money(dues[1].used, { bare: true }) + '</b></div>' : '') +
          '</div>';
      }
      if (pExp) {
        var cats = M.rollupMain('expense', m).filter(function (r) { return r.total > 0; }).slice(0, 4);
        side += '<div class="box"><div class="t">المصروف على إيه</div>' +
          (cats.map(function (c) {
            return '<div class="r"><span>' + U.esc(c.name) + '</span><b>' + U.money(c.total, { bare: true }) + '</b></div>';
          }).join('') || '<div class="r"><span>مفيش مصاريف الشهر ده</span><b></b></div>') + '</div>';
      }
      if (pLoan) {
        side += '<div class="box"><div class="t">مستحق عند آخرين</div><div class="v" style="color:var(--money-in)">' + U.money(t.receivable, { bare: true }) + '</div>' +
          '<div class="r"><span>مستحق عليك</span><b>' + U.money(t.receivableCredit, { bare: true }) + '</b></div>' +
          '<div class="r"><span>المديونية</span><b><button class="btn btn-sm btn-ghost" data-goto="debt">التفاصيل</button></b></div></div>';
      }
      side += '</div>';

      return '<div class="mq-wrap">' + cells +
        '<div class="mq-grid">' + gauge + accPanel + side + '</div>' + txPanel + '</div>';
    },

    mount: function (root) {
      U.on(root, 'click', '[data-toggle-party]', function (e, el) {
        var name = el.getAttribute('data-toggle-party');
        window.__openParty = window.__openParty || {};
        window.__openParty[name] = !window.__openParty[name];
        App.render();
      });
      U.on(root, 'click', '[data-collect-party]', function (e, el) {
        if (window.VH && VH.collectParty) VH.collectParty(el.getAttribute('data-collect-party'));
      });

      /* ---- بوب-أوفر تفاصيل الكاش: ملزوق في الكارت، مش بيكبّر ولا بيزحزح حاجة ---- */
      var cashBtn = root.querySelector('[data-cash-pop]');
      var pop = null, popBg = null, lastFocus = null;

      function closePop() {
        if (!pop) return;
        pop.remove(); if (popBg) popBg.remove();
        pop = null; popBg = null;
        if (cashBtn) { cashBtn.setAttribute('aria-expanded', 'false'); cashBtn.classList.remove('open'); }
        document.removeEventListener('keydown', onKey);
        if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
        lastFocus = null;
      }
      function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); closePop(); } }

      function openPop() {
        if (!cashBtn || pop) return;
        lastFocus = cashBtn;
        var accs = M.accountsOrdered();
        var tt = M.totals();
        var total = accs.reduce(function (t, a) { return t + M.accountBalance(a.id); }, 0);
        var rows = accs.map(function (a) {
          var b = M.accountBalance(a.id);
          return '<div class="cash-row"><span class="cash-dot" style="background:' + (a.color || '#8b9a95') + '"></span>' +
            '<span class="cash-name">' + U.esc(a.name) + '</span>' +
            '<b class="cash-amt' + (b < 0 ? ' neg' : '') + '">' + U.money(b) + '</b></div>';
        }).join('');
        popBg = document.createElement('div');
        popBg.className = 'cash-pop-bg';
        popBg.setAttribute('data-cash-close', '');
        pop = document.createElement('div');
        pop.className = 'cash-pop';
        pop.setAttribute('role', 'dialog');
        pop.setAttribute('aria-label', 'تفاصيل الأرصدة');
        pop.tabIndex = -1;
        pop.innerHTML =
          '<div class="cash-pop-rows">' + rows + '</div>' +
          '<div class="cash-pop-sec">' +
            '<div class="cash-pop-sec-t">عليك</div>' +
            (VH.can('cards') ? '<div class="cash-row"><span class="cash-name">مستخدم من الكروت</span><b class="cash-amt neg">' + U.money(tt.cardsDue) + '</b></div>' : '') +
            (VH.can('tx_loan') ? '<div class="cash-row"><span class="cash-name">مستحق عند آخرين</span><b class="cash-amt neg">' + U.money(tt.receivable) + '</b></div>' : '') +
          '</div>' +
          '<div class="cash-pop-net"><span>صافي المركز</span><b class="' + (tt.netWorth < 0 ? 'neg' : '') + '">' + U.money(tt.netWorth) + '</b></div>';
        document.body.appendChild(popBg);
        document.body.appendChild(pop);
        cashBtn.setAttribute('aria-expanded', 'true');
        cashBtn.classList.add('open');
        /* المكان: تحت الكارت على الديسكتوب، شيت من تحت على الموبايل (CSS بيتكفل بالشكل) */
        var r = (cashBtn.closest('.kpi') || cashBtn.closest('.mq-side') || cashBtn).getBoundingClientRect();
        if (window.innerWidth > 860) {
          var w = Math.max(270, Math.min(360, r.width + 30));
          var right = Math.max(12, Math.min(window.innerWidth - w - 12, window.innerWidth - r.right));
          pop.style.width = w + 'px';
          pop.style.right = right + 'px';
          var top = r.bottom - 6;                       /* بيدخل تحت الكارت شوية زي الموك-أب */
          pop.style.top = top + 'px';
          var ph = pop.offsetHeight;
          if (top + ph > window.innerHeight - 12) {     /* لو مفيش مكان تحت، يقلب فوق الكارت */
            pop.style.top = Math.max(12, r.top - ph + 6) + 'px';
          }
        }
        popBg.onclick = closePop;
        document.addEventListener('keydown', onKey);
        pop.focus();
      }

      if (cashBtn) {
        cashBtn.onclick = function (e) { e.preventDefault(); e.stopPropagation(); if (pop) closePop(); else openPop(); };
      }
      U.on(root, 'click', '[data-cash-close]', function () { closePop(); });
      U.on(root, 'click', '[data-goto]', function (e, el) { closePop(); App.go(el.getAttribute('data-goto')); });
    }
  };
})();
