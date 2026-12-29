// SIGNAL 信号志 — 渐进增强交互脚本（无框架依赖，严格遵守可访问性与减弱动态偏好）

const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1. 三轨联动桌面导航 & 移动端三段折叠索引
function initNavigation(): void {
  const trackTriggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-track-trigger]'));

  const closeAllDesktopPanels = (returnFocusTo?: HTMLElement | null) => {
    for (const btn of trackTriggers) {
      const panelId = btn.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;
      btn.setAttribute('aria-expanded', 'false');
      if (panel) panel.hidden = true;
    }
    if (returnFocusTo) returnFocusTo.focus();
  };

  for (const btn of trackTriggers) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const panelId = btn.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;
      if (!panel) return;
      const willOpen = btn.getAttribute('aria-expanded') !== 'true';
      closeAllDesktopPanels();
      if (willOpen) {
        btn.setAttribute('aria-expanded', 'true');
        panel.hidden = false;
        if (!prefersReducedMotion() && typeof panel.animate === 'function') {
          panel.animate(
            [
              { opacity: 0, transform: 'translateY(-4px)' },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: 160, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        }
      }
    });
  }

  document.addEventListener('click', (e) => {
    const target = e.target as Node | null;
    if (target && !(target as Element).closest('.site-nav')) {
      closeAllDesktopPanels();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const openBtn = trackTriggers.find((b) => b.getAttribute('aria-expanded') === 'true');
      if (openBtn) {
        closeAllDesktopPanels(openBtn);
      }
    }
  });

  // 移动端三段折叠索引
  const mobileToggle = document.getElementById('mobile-index-toggle') as HTMLButtonElement | null;
  const mobileContainer = document.getElementById('mobile-three-track-index');

  if (mobileToggle && mobileContainer) {
    mobileToggle.addEventListener('click', () => {
      const willOpen = mobileToggle.getAttribute('aria-expanded') !== 'true';
      mobileToggle.setAttribute('aria-expanded', String(willOpen));
      mobileContainer.hidden = !willOpen;
      if (willOpen && !prefersReducedMotion() && typeof mobileContainer.animate === 'function') {
        mobileContainer.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 180, easing: 'ease-out' }
        );
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileToggle.getAttribute('aria-expanded') === 'true') {
        mobileToggle.setAttribute('aria-expanded', 'false');
        mobileContainer.hidden = true;
        mobileToggle.focus();
      }
    });
  }

  const mobileGroupBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mobile-track-btn]'));
  for (const btn of mobileGroupBtns) {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('aria-controls');
      const panel = targetId ? document.getElementById(targetId) : null;
      if (!panel) return;
      const willOpen = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(willOpen));
      panel.hidden = !willOpen;
    });
  }
}

// 2. 目录数据表排序与筛选（原位 moveBefore/append 重排，单播报 status）
function initDirectoryTable(): void {
  const root = document.querySelector<HTMLElement>('[data-directory-root]');
  if (!root) return;

  const table = root.querySelector<HTMLTableElement>('#provider-directory-table');
  const tbody = table?.tBodies[0];
  const searchInput = root.querySelector<HTMLInputElement>('[data-dir-search]');
  const statusSelect = root.querySelector<HTMLSelectElement>('[data-dir-status]');
  const countLabel = root.querySelector<HTMLElement>('[data-dir-count]');
  const liveStatus = root.querySelector<HTMLElement>('#dir-live-status');

  if (!table || !tbody) return;

  const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
  const allRows = Array.from(tbody.rows);

  const moveRow = (row: HTMLTableRowElement) => {
    if ('moveBefore' in Element.prototype && typeof (tbody as unknown as { moveBefore: (n: Node, ref: Node | null) => void }).moveBefore === 'function') {
      (tbody as unknown as { moveBefore: (n: Node, ref: Node | null) => void }).moveBefore(row, null);
    } else {
      tbody.append(row);
    }
  };

  const sortBy = (button: HTMLButtonElement) => {
    const th = button.closest('th');
    if (!th || !table.tHead) return;
    const direction = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';

    for (const header of Array.from(table.tHead.rows[0].cells)) {
      header.removeAttribute('aria-sort');
    }
    th.setAttribute('aria-sort', direction);

    const colIndex = th.cellIndex;
    const type = th.dataset.type || 'string';
    const factor = direction === 'ascending' ? 1 : -1;

    const rows = Array.from(tbody.rows);
    const getVal = (row: HTMLTableRowElement): string =>
      row.cells[colIndex]?.dataset.value ?? row.cells[colIndex]?.textContent?.trim() ?? '';

    rows.sort((a, b) => {
      const va = getVal(a);
      const vb = getVal(b);
      if (type === 'number') {
        return factor * (Number(va) - Number(vb));
      }
      return factor * collator.compare(va, vb);
    });

    const applyReorder = () => {
      for (const row of rows) moveRow(row);
    };

    if (!prefersReducedMotion() && typeof (document as unknown as { startViewTransition?: (cb: () => void) => void }).startViewTransition === 'function') {
      try {
        (document as unknown as { startViewTransition: (cb: () => void) => void }).startViewTransition(applyReorder);
      } catch {
        applyReorder();
      }
    } else {
      applyReorder();
    }

    if (liveStatus) {
      liveStatus.textContent = `已按${button.textContent?.trim()} ${direction === 'ascending' ? '升序' : '降序'}排列，共 ${rows.length} 条记录`;
    }
  };

  table.addEventListener('command', (e: Event) => {
    const cmdEvent = e as Event & { command?: string; source?: HTMLElement };
    if (cmdEvent.command === '--sort' && cmdEvent.source instanceof HTMLButtonElement) {
      sortBy(cmdEvent.source);
    }
  });

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    const btns = Array.from(table.querySelectorAll<HTMLButtonElement>('thead button[command="--sort"]'));
    for (const btn of btns) {
      btn.addEventListener('click', () => sortBy(btn));
    }
  }

  const applyFilter = () => {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const filterVal = statusSelect?.value || 'all';
    let visibleCount = 0;

    for (const row of allRows) {
      const name = row.dataset.name || '';
      const aliases = row.dataset.aliases || '';
      const placement = row.dataset.placement || '';
      const verification = row.dataset.verification || '';
      const hasLogo = row.dataset.hasLogo === 'true';
      const hasPlans = row.dataset.hasPlans === 'true';
      const hasCoupon = row.dataset.hasCoupon === 'true';
      const isSpecialLine = row.dataset.specialLine === 'true';
      const hasPayg = row.dataset.payg === 'true';
      const isAi = row.dataset.ai === 'true';
      const isUnlimited = row.dataset.unlimited === 'true';
      const risk = row.dataset.risk || 'normal';

      const matchesText = !q || name.includes(q) || aliases.includes(q);
      let matchesStatus = true;
      if (filterVal === 'sponsored') matchesStatus = placement === 'sponsored';
      else if (filterVal === 'special_line') matchesStatus = isSpecialLine && risk === 'normal';
      else if (filterVal === 'payg') matchesStatus = hasPayg && risk === 'normal';
      else if (filterVal === 'ai_unlock') matchesStatus = isAi && risk === 'normal';
      else if (filterVal === 'unlimited_devices') matchesStatus = isUnlimited && risk === 'normal';
      else if (filterVal === 'has_plans') matchesStatus = hasPlans;
      else if (filterVal === 'has_coupon') matchesStatus = hasCoupon;
      else if (filterVal === 'link_verified') matchesStatus = verification === 'link_verified';
      else if (filterVal === 'manual_review') matchesStatus = verification === 'manual_review';
      else if (filterVal === 'has_logo') matchesStatus = hasLogo;

      const show = matchesText && matchesStatus;
      row.hidden = !show;
      if (show) visibleCount += 1;
    }

    if (countLabel) {
      countLabel.textContent = `当前显示 ${visibleCount} / ${allRows.length} 家`;
    }
    if (liveStatus) {
      liveStatus.textContent = `目录筛选更新，当前显示 ${visibleCount} 家服务商`;
    }
  };

  searchInput?.addEventListener('input', applyFilter);
  statusSelect?.addEventListener('change', applyFilter);
}

// 3. 消费决策器（不虚构未核验适配性，仅给出消费风险边界与已核验链接参考）
function initDecisionWidget(): void {
  const widget = document.querySelector<HTMLElement>('[data-decision-widget]');
  if (!widget) return;

  const useCaseSel = widget.querySelector<HTMLSelectElement>('[data-dec-usecase]');
  const budgetSel = widget.querySelector<HTMLSelectElement>('[data-dec-budget]');
  const systemSel = widget.querySelector<HTMLSelectElement>('[data-dec-system]');
  const outputBox = widget.querySelector<HTMLElement>('[data-dec-output]');

  const renderAdvice = () => {
    if (!useCaseSel || !budgetSel || !systemSel || !outputBox) return;
    const useCase = useCaseSel.value;
    const budget = budgetSel.value;
    const system = systemSel.value;

    const clientMap: Record<string, { name: string; url: string; note: string }> = {
      windows: { name: 'Clash Verge Rev / v2rayN', url: '/decode/clients/clash-verge-rev/', note: 'Windows 桌面建议开源 Mihomo/Xray 客户端并校验 SHA256。' },
      macos: { name: 'Clash Verge Rev / Surge', url: '/decode/clients/clash-verge-rev/', note: 'macOS 注重系统代理清理与增强模式路由边界。' },
      ios: { name: 'Shadowrocket / Stash / Quantumult X', url: '/decode/clients/shadowrocket/', note: 'iOS 需使用海外区个人 Apple ID 在 App Store 下载。' },
      android: { name: 'v2rayNG / Hiddify', url: '/decode/clients/v2rayn/', note: 'Android 需在电池优化白名单中放行后台常驻。' },
    };

    const budgetAdvice: Record<string, string> = {
      trial: '当前目录已补全 47 家机场套餐报价与简介：建议先核对是否支持单月或低价试用（如鲲鹏加速、大哥云等提供试用档），勿盲目长期买断。',
      monthly: '月付策略可把服务波动与跑路损失控制在单月周期内；请利用“成本实验室”输入实付金额与节点倍率计算真实每 GB 支出。',
      backup: '容灾备用方案关键在于与主力使用不同上游线路，可在目录中选择提供“不限时流量包”的机场（如极连云、速界、山海、瞬云等）作为防失联备用。',
    };

    const useCaseAdvice: Record<string, string> = {
      browse: '常规网页与学术检索：不必盲从高溢价专线话术，稳定性取决于当地运营商到中转入口的丢包率。',
      ai: 'AI 工具协作（ChatGPT/Claude/Gemini）：决定成功率的核心是出口 IP 信誉与低并发污染，目前各家 IP 实测均待补证，不保证特定节点可用。',
      media: '流媒体与高清视频：带宽消耗极大（4K 约 3–7GB/小时），请先在成本计算器中确认流量配额与倍率系数。',
      dev: '独立开发与 CLI/Git：注意终端默认不走 HTTP 系统代理，需开启 TUN 虚拟网卡或显式配置代理环境变量。',
    };

    const client = clientMap[system] || clientMap.windows;

    outputBox.innerHTML = `
      <div class="editorial-box editorial-box--tint">
        <p class="mono mb-1" style="font-size:0.78rem;color:var(--vermilion-ink);">机场选购参考建议（不编造未测评分）</p>
        <ul style="display:grid;gap:0.5rem;font-size:0.92rem;margin-block-end:0.85rem;">
          <li><strong>场景重点：</strong>${useCaseAdvice[useCase] || ''}</li>
          <li><strong>付费风控：</strong>${budgetAdvice[budget] || ''}</li>
          <li><strong>配套客户端：</strong><a href="${client.url}" style="font-weight:700;">${client.name}</a> — ${client.note}</li>
        </ul>
        <p style="font-size:0.84rem;color:var(--muted-ink);margin-block-end:0.65rem;">
          提示：本站已补全 47 家机场的简介特点、优惠码与完整套餐价格表（共 57 家目录）；下单前建议对比前三席合作机场与前八位重点推荐档案：
        </p>
        <div class="flex-wrap-gap">
          <a href="/dossier/jilianyun/" class="btn btn--sm">01 极连云档案</a>
          <a href="/dossier/guangnianti/" class="btn btn--sm">02 光年梯档案</a>
          <a href="/dossier/kuaili/" class="btn btn--sm">03 快狸档案</a>
          <a href="/select/directory/" class="btn btn--sm btn--primary">看57家机场排行榜</a>
        </div>
      </div>
    `;
  };

  useCaseSel?.addEventListener('change', renderAdvice);
  budgetSel?.addEventListener('change', renderAdvice);
  systemSel?.addEventListener('change', renderAdvice);
  renderAdvice();
}

// 4. 套餐成本计算器（未知/非法数值不计算）
function initCostCalculators(): void {
  const roots = Array.from(document.querySelectorAll<HTMLElement>('[data-cost-lab]'));
  for (const root of roots) {
    const priceInput = root.querySelector<HTMLInputElement>('[data-cost-price]');
    const monthsInput = root.querySelector<HTMLInputElement>('[data-cost-months]');
    const gbInput = root.querySelector<HTMLInputElement>('[data-cost-gb]');
    const multInput = root.querySelector<HTMLInputElement>('[data-cost-mult]');

    const outOneTime = root.querySelector<HTMLElement>('[data-out-onetime]');
    const outMonthly = root.querySelector<HTMLElement>('[data-out-monthly]');
    const outPerGb = root.querySelector<HTMLElement>('[data-out-pergb]');
    const outEffectiveGb = root.querySelector<HTMLElement>('[data-out-effectivegb]');

    const recalc = () => {
      const price = Number(priceInput?.value);
      const months = Number(monthsInput?.value);
      const gb = Number(gbInput?.value);
      const mult = Number(multInput?.value || '1');

      const validPrice = Number.isFinite(price) && price > 0;
      const validMonths = Number.isFinite(months) && months > 0;
      const validGb = Number.isFinite(gb) && gb > 0;
      const validMult = Number.isFinite(mult) && mult > 0;

      if (outOneTime) {
        outOneTime.textContent = validPrice ? `¥${price.toFixed(2)}` : '未知（待输入）';
      }
      if (outMonthly) {
        outMonthly.textContent = validPrice && validMonths ? `¥${(price / months).toFixed(2)} / 月` : '未知（不计算）';
      }
      if (outEffectiveGb) {
        outEffectiveGb.textContent = validGb && validMult ? `${(gb / mult).toFixed(1)} GB / 月` : '未知（不计算）';
      }
      if (outPerGb) {
        if (validPrice && validMonths && validGb && validMult) {
          const monthlyCost = price / months;
          const realGb = gb / mult;
          outPerGb.textContent = `¥${(monthlyCost / realGb).toFixed(3)} / GB`;
        } else {
          outPerGb.textContent = '未知（不计算）';
        }
      }
    };

    [priceInput, monthsInput, gbInput, multInput].forEach((el) => {
      el?.addEventListener('input', recalc);
    });
    recalc();
  }
}

// 5. 并排对比实验室 (/lab/compare/)
function initCompareLab(): void {
  const root = document.querySelector<HTMLElement>('[data-compare-lab]');
  if (!root) return;
  const dataEl = document.getElementById('compare-providers-data');
  if (!dataEl) return;

  interface CompareProvider {
    displayOrder: number;
    name: string;
    slug: string;
    placement: string;
    publishLink: boolean;
    probeHttpStatus: number | null;
    manualQueueReasons: string[];
    priceSummary: string | null;
    couponText: string | null;
    traffic: string | null;
    routes: string | null;
    protocols: string | null;
    unlockSummary: string | null;
    ipType: string | null;
    deviceLimit: string | null;
    refundPolicy: string | null;
    riskStatus: string;
    evidenceCount: number;
    hasLogo: boolean;
  }

  let list: CompareProvider[] = [];
  try {
    list = JSON.parse(dataEl.textContent || '[]');
  } catch {
    return;
  }

  const bySlug = new Map(list.map((p) => [p.slug, p]));
  const selects = Array.from(root.querySelectorAll<HTMLSelectElement>('[data-compare-select]'));
  const tbody = root.querySelector<HTMLTableSectionElement>('[data-compare-tbody]');
  const headerCells = Array.from(root.querySelectorAll<HTMLElement>('[data-compare-col]'));

  const esc = (str: string): string =>
    str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const render = () => {
    if (!tbody) return;
    const chosen = selects.map((s) => bySlug.get(s.value) || null);

    headerCells.forEach((cell, idx) => {
      const p = chosen[idx];
      cell.textContent = p ? `#${String(p.displayOrder).padStart(2, '0')} ${p.name}` : `席位 ${idx + 1}`;
    });

    const rows: Array<{ label: string; get: (p: CompareProvider) => string }> = [
      { label: '目录收录顺位', get: (p) => `第 ${p.displayOrder} 位` },
      { label: '席位披露属性', get: (p) => (p.placement === 'sponsored' ? '合作推荐席位' : '目录收录') },
      {
        label: '链接安全核验',
        get: (p) =>
          p.riskStatus !== 'normal'
            ? `⚠️ 高危/跑路拦截：${esc(p.manualQueueReasons.join('；'))}`
            : p.publishLink
              ? `HTTPS 已核验 (HTTP ${p.probeHttpStatus})`
              : `人工核验队列：${esc(p.manualQueueReasons.join('；') || '待审核')}`,
      },
      { label: '起步价格 / 套餐', get: (p) => esc(p.priceSummary || '待核验 (null)') },
      { label: '优惠码 / 折扣', get: (p) => esc(p.couponText || '待核验 (null)') },
      { label: '流量规格', get: (p) => esc(p.traffic || '待核验 (null)') },
      { label: '设备数限制', get: (p) => esc(p.deviceLimit || '待核验 (null)') },
      { label: '线路架构', get: (p) => esc(p.routes || '待核验 (null)') },
      { label: '支持协议', get: (p) => esc(p.protocols || '待核验 (null)') },
      { label: 'AI / 流媒体解锁', get: (p) => esc(p.unlockSummary || '待核验 (null)') },
      { label: '出口 IP 类型', get: (p) => esc(p.ipType || '待核验 (null)') },
      { label: '退款政策', get: (p) => esc(p.refundPolicy || '待核验 (null)') },
      { label: '当前证据条目', get: (p) => `${p.evidenceCount} 条记录` },
      {
        label: '详情档案',
        get: (p) => `<a href="/dossier/${esc(p.slug)}/" class="btn btn--sm">查看完整套餐与档案</a>`,
      },
    ];

    tbody.innerHTML = rows
      .map(
        (r) => `
      <tr>
        <th scope="row">${r.label}</th>
        ${chosen.map((p) => `<td>${p ? r.get(p) : '—'}</td>`).join('')}
      </tr>`
      )
      .join('');
  };

  selects.forEach((s) => s.addEventListener('change', render));
  render();
}

// 6. 阅读进度条 & 温和磁吸按钮（尊重 prefers-reduced-motion）
function initReadingProgressAndMotion(): void {
  const bar = document.getElementById('reading-progress');
  if (bar) {
    const updateProgress = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      bar.style.setProperty('--read-progress', ratio.toFixed(4));
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
  }

  if (prefersReducedMotion()) return;

  const magnetBtns = Array.from(document.querySelectorAll<HTMLElement>('[data-magnetic]'));
  for (const btn of magnetBtns) {
    btn.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const rect = btn.getBoundingClientRect();
      const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 6;
      const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 4;
      btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    });
    btn.addEventListener('pointerleave', () => {
      btn.style.transform = '';
    });
  }
}

// 7. Pagefind 站内搜索弹窗与独立搜索页挂载
function mountPagefind(container: HTMLElement, initialQuery = ''): void {
  if (container.dataset.mounted === 'true') return;
  container.dataset.mounted = 'true';

  const script = document.createElement('script');
  script.src = '/pagefind/pagefind-ui.js';
  script.onload = () => {
    const PagefindUI = (window as unknown as { PagefindUI?: new (opts: Record<string, unknown>) => { triggerSearch?: (q: string) => void } }).PagefindUI;
    if (PagefindUI) {
      const ui = new PagefindUI({
        element: container,
        showSubResults: true,
        showImages: false,
        translations: {
          placeholder: '搜索服务商、问题、客户端或技术词…',
          zero_results: '未找到 “[SEARCH_TERM]” 的相关记录，请换用关键词或前往问题诊所浏览。',
          many_results: '找到 [COUNT] 条匹配结果',
          one_result: '找到 1 条匹配结果',
          searching: '检索中…',
        },
      });
      if (initialQuery && typeof ui.triggerSearch === 'function') {
        ui.triggerSearch(initialQuery);
      }
    }
  };
  script.onerror = () => {
    container.innerHTML = '<p>静态索引尚未构建或正在初始化，请使用目录表与问题诊所进行浏览。</p>';
  };
  document.head.appendChild(script);
}

function initSearchDialog(): void {
  const openBtn = document.getElementById('open-search-dialog');
  const closeBtn = document.getElementById('close-search-dialog');
  const dialog = document.getElementById('site-search-dialog') as HTMLDialogElement | null;
  const dialogContainer = document.getElementById('dialog-pagefind-container');
  const pageContainer = document.getElementById('page-pagefind-container');

  if (pageContainer) {
    const qParam = new URLSearchParams(window.location.search).get('q') || '';
    mountPagefind(pageContainer, qParam);
  }

  if (openBtn && dialog) {
    openBtn.addEventListener('click', () => {
      if (dialogContainer) mountPagefind(dialogContainer);
      dialog.showModal();
      setTimeout(() => {
        const input = dialog.querySelector<HTMLInputElement>('input');
        input?.focus();
      }, 60);
    });
  }

  closeBtn?.addEventListener('click', () => dialog?.close());

  dialog?.addEventListener('click', (e) => {
    if (e.target === dialog) {
      dialog.close();
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initDirectoryTable();
  initDecisionWidget();
  initCostCalculators();
  initCompareLab();
  initReadingProgressAndMotion();
  initSearchDialog();
});
